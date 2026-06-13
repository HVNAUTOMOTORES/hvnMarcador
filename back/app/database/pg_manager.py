"""
pg_manager.py — Operaciones PostgreSQL para FastAPI.
Compatible con PostgreSQL 10+. Sin pgvector.
"""
from __future__ import annotations

import os
import pickle
from typing import Optional

import numpy as np
import psycopg2
import psycopg2.extras

PG_DSN = os.getenv(
    "PG_DSN",
    "host=localhost port=5433 dbname=postgres user=postgres password=123"
)


def _connect():
    conn = psycopg2.connect(PG_DSN)
    conn.autocommit = False
    return conn


# ── Usuarios ──────────────────────────────────────────────────────────────────

def get_all_active_users() -> list[dict]:
    with _connect() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT id, name, department, admin, created_at "
                "FROM users WHERE active = TRUE ORDER BY name"
            )
            return [dict(r) for r in cur.fetchall()]


def add_user(name: str, department: str, admin: int = 0) -> int:
    with _connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO users (name, department, admin) VALUES (%s, %s, %s) RETURNING id",
                (name.strip(), department.strip(), admin),
            )
            user_id = cur.fetchone()[0]
        conn.commit()
    return user_id


def update_user(user_id: int, name: str, department: str) -> None:
    with _connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE users SET name=%s, department=%s WHERE id=%s",
                (name.strip(), department.strip(), user_id),
            )
        conn.commit()


def delete_user(user_id: int) -> None:
    with _connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE access_logs SET user_id = NULL WHERE user_id = %s",
                (user_id,)
            )
            cur.execute("DELETE FROM users WHERE id = %s", (user_id,))
        conn.commit()


# ── Embeddings ────────────────────────────────────────────────────────────────

def add_embeddings_batch(user_id: int, embeddings: list[np.ndarray]) -> None:
    vecs = [
        (user_id, psycopg2.Binary(pickle.dumps(e.astype(np.float32))), 1.0)
        for e in embeddings
    ]
    with _connect() as conn:
        with conn.cursor() as cur:
            psycopg2.extras.execute_values(
                cur,
                "INSERT INTO embeddings (user_id, embedding, quality_score) VALUES %s",
                vecs,
            )
        conn.commit()


def load_all_embeddings() -> list[dict]:
    with _connect() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("""
                SELECT e.user_id, u.name, u.department, u.admin, e.embedding
                FROM   embeddings e
                JOIN   users u ON u.id = e.user_id
                WHERE  u.active = TRUE
            """)
            rows = cur.fetchall()

    result = []
    for row in rows:
        try:
            emb = pickle.loads(bytes(row['embedding']))
            result.append({
                "user_id":    row["user_id"],
                "name":       row["name"],
                "department": row["department"],
                "is_admin":   bool(row["admin"]), # Convertimos el 1 o 0 a True/False
                "embedding":  emb.astype(np.float32),
            })
        except Exception:
            continue
    return result


# ── Reconocimiento ────────────────────────────────────────────────────────────

def find_best_match(
    query: np.ndarray,
    cosine_threshold: float = 0.40,
) -> Optional[dict]:
    todos = load_all_embeddings()
    if not todos:
        return None

    q      = query.astype(np.float32).flatten()
    q_norm = q / (np.linalg.norm(q) + 1e-10)

    best_sim   = -1.0
    best_entry = None

    for entry in todos:
        emb      = entry["embedding"].flatten()
        emb_norm = emb / (np.linalg.norm(emb) + 1e-10)
        sim      = float(np.dot(q_norm, emb_norm))
        if sim > best_sim:
            best_sim   = sim
            best_entry = entry

    if best_sim < cosine_threshold or best_entry is None:
        return None

    return {
        "user_id":    best_entry["user_id"],
        "name":       best_entry["name"],
        "department": best_entry["department"],
        "is_admin":   best_entry["is_admin"],  # <-- ENVIAMOS EL PRIVILEGIO A LA API
        "similarity": best_sim,
    }

# ── Logs ──────────────────────────────────────────────────────────────────────

def log_access(
    status: str,
    confidence: float = 0.0,
    user_id: Optional[int] = None,
    user_name: Optional[str] = None,
    department: Optional[str] = None,
) -> None:
    with _connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO access_logs "
                "(user_id, user_name, department, confidence, status) "
                "VALUES (%s, %s, %s, %s, %s)",
                (user_id, user_name, department, round(confidence, 2), status),
            )
        conn.commit()


def get_recent_logs(limit: int = 100) -> list[dict]:
    with _connect() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("""
                SELECT id, user_name, department, timestamp, confidence, status
                FROM   access_logs
                ORDER  BY timestamp DESC
                LIMIT  %s
            """, (limit,))
            return [dict(r) for r in cur.fetchall()]
