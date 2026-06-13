"""
api_app.py — API FastAPI completa. Sin PostgREST.
Maneja reconocimiento, registro, usuarios y logs.
"""
from __future__ import annotations

# ── Compatibilidad de Rutas ──────────────────────────────────────────────────
import sys
from pathlib import Path

ROOT = Path(__file__).parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
# ──────────────────────────────────────────────────────────────────────────

import base64
import hashlib
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import config
from app.database.pg_manager import (
    find_best_match,
    log_access,
    add_user,
    add_embeddings_batch,
    get_all_active_users,
    get_recent_logs,
    delete_user,
    update_user,
)
from app.recognition.face_detector import FaceDetector
from app.recognition.face_embedder import FaceEmbedder

app = FastAPI(title="Face Recognition API", version="1.0")

# ── CORS ──────────────────────────────────────────────────────────────────────
# Ponemos las URLs exactas para que el navegador no tenga dudas
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://21jm3j64-8000.brs.devtunnels.ms",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],   # ← agregar esto
)

# ── Modelos ML ────────────────────────────────────────────────────────────────
detector = FaceDetector()
embedder = FaceEmbedder()

# ── Schemas ───────────────────────────────────────────────────────────────────

class ImagenPayload(BaseModel):
    imagen: str

class RegistrarPayload(BaseModel):
    nombre:       str
    departamento: str = ""
    imagenes:     list[str]
    is_admin:     bool = False

class AdminLogin(BaseModel):
    password: str

class UpdateUsuario(BaseModel):
    name:       str
    department: str = ""

# ── Helpers ───────────────────────────────────────────────────────────────────

def _decodificar(b64: str) -> np.ndarray:
    if "," in b64:
        b64 = b64.split(",")[1]
    arr   = np.frombuffer(base64.b64decode(b64), dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=400, detail="Imagen inválida")
    return frame

def _extraer_embedding(b64: str) -> Optional[np.ndarray]:
    try:
        frame = _decodificar(b64)
        faces = detector.detect(frame)
        if faces is None or len(faces) != 1:
            return None
        return embedder.extract(frame, faces[0])
    except Exception:
        return None

# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok"}

# ── Admin ─────────────────────────────────────────────────────────────────────

@app.post("/api/admin/login")
def admin_login(payload: AdminLogin):
    h = hashlib.sha256(payload.password.encode()).hexdigest()
    if h != config.ADMIN_PASSWORD_HASH:
        raise HTTPException(status_code=401, detail="Contraseña incorrecta")
    return {"autenticado": True}

@app.post("/api/admin/login-facial")
def admin_login_facial(payload: ImagenPayload):
    frame = _decodificar(payload.imagen)
    faces = detector.detect(frame)

    if faces is None:
        return {"autenticado": False, "mensaje": "No se detectó ningún rostro"}
    if len(faces) > 1:
        return {"autenticado": False, "mensaje": "Múltiples rostros detectados"}

    embedding = embedder.extract(frame, faces[0])
    match     = find_best_match(embedding, config.COSINE_THRESHOLD)

    if match and match.get("is_admin") is True:
        return {
            "autenticado": True,
            "nombre": match["name"],
            "mensaje": f"Bienvenido Administrador: {match['name']}"
        }

    return {"autenticado": False, "mensaje": "Acceso denegado: El rostro no cuenta con permisos de Administrador"}

# ── Usuarios ──────────────────────────────────────────────────────────────────

@app.get("/api/usuarios")
def listar_usuarios():
    return get_all_active_users()

@app.patch("/api/usuarios/{user_id}")
def editar_usuario(user_id: int, payload: UpdateUsuario):
    update_user(user_id, payload.name, payload.department)
    return {"ok": True}

@app.delete("/api/usuarios/{user_id}")
def eliminar_usuario(user_id: int):
    delete_user(user_id)
    return {"ok": True}

# ── Logs ──────────────────────────────────────────────────────────────────────

@app.get("/api/logs")
def obtener_logs(limit: int = 100):
    return get_recent_logs(limit)

# ── Reconocimiento y Registro ────────────────────────────────────────────────

@app.post("/api/reconocer")
def reconocer(payload: ImagenPayload):
    frame = _decodificar(payload.imagen)
    faces = detector.detect(frame)

    if faces is None:
        log_access(status="no_face")
        return {"conocido": False, "mensaje": "No se detectó ningún rostro"}

    if len(faces) > 1:
        log_access(status="multiple_faces")
        return {"conocido": False, "mensaje": "Múltiples rostros detectados"}

    embedding = embedder.extract(frame, faces[0])
    match     = find_best_match(embedding, config.COSINE_THRESHOLD)

    if match:
        confianza = round(match["similarity"] * 100, 1)
        log_access(
            status     = "granted",
            confidence = confianza,
            user_id    = match["user_id"],
            user_name  = match["name"],
            department = match["department"],
        )
        return {
            "conocido":     True,
            "nombre":       match["name"],
            "departamento": match["department"],
            "confianza":    confianza,
            "mensaje":      f"Acceso concedido a {match['name']}",
        }

    log_access(status="denied", confidence=0.0)
    return {"conocido": False, "confianza": 0.0, "mensaje": "Usuario desconocido"}

@app.post("/api/registrar")
def registrar_usuario(payload: RegistrarPayload):
    embeddings_validos: list[np.ndarray] = []
    for b64 in payload.imagenes:
        emb = _extraer_embedding(b64)
        if emb is not None:
            embeddings_validos.append(emb)

    if len(embeddings_validos) < config.MIN_EMBEDDINGS_REQUIRED:
        raise HTTPException(
            status_code=422,
            detail=f"Se necesitan {config.MIN_EMBEDDINGS_REQUIRED} capturas válidas."
        )

    # Nota: Asegúrate de que tu pg_manager.py add_user acepte el parámetro is_admin
    user_id = add_user(payload.nombre, payload.departamento, admin=int(payload.is_admin))
    add_embeddings_batch(user_id, embeddings_validos)

    return {"ok": True, "mensaje": f"Usuario '{payload.nombre}' registrado."}