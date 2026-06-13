import { useRef, useState, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import {
  Card, CardContent, Typography, Button, TextField,
  Box, LinearProgress, Chip, Alert, CircularProgress, Stack,
  FormControlLabel, Switch, Divider
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  AdminPanelSettings as AdminIcon,
  CameraAlt as CameraAltIcon,
  PersonAdd as PersonAddIcon,
} from '@mui/icons-material';
import { registrarUsuario } from '../api/postgrest.js';

const INSTRUCCIONES = [
  { key: 'center', label: 'Mire al frente', emoji: '😐' },
  { key: 'left', label: 'Gire a la izquierda', emoji: '👈' },
  { key: 'right', label: 'Gire a la derecha', emoji: '👉' },
  { key: 'up', label: 'Mire hacia arriba', emoji: '☝️' },
  { key: 'down', label: 'Mire hacia abajo', emoji: '👇' },
  { key: 'smile', label: 'Ahora sonría', emoji: '😄' },
];

const FOTOS_POR_POSICION = 10;
const INTERVALO_MS = 300;

const E = {
  INICIO: 'inicio',      // ← pantalla de bienvenida, cámara apagada
  PREVIEW: 'preview',     // ← cámara encendida, esperando que presione "Iniciar"
  CAPTURANDO: 'capturando',  // ← tomando fotos automáticamente
  FORMULARIO: 'formulario',
  ENVIANDO: 'enviando',
  LISTO: 'listo',
  ERROR: 'error',
};

export default function Registro() {
  const webcamRef = useRef(null);
  const intervaloRef = useRef(null);

  const [estado, setEstado] = useState(E.INICIO);
  const [posicion, setPosicion] = useState(0);
  const [fotosPosicion, setFotosPosicion] = useState(0);
  const [todasLasFotos, setTodasLasFotos] = useState([]);

  const [nombre, setNombre] = useState('');
  const [departamento, setDepartamento] = useState('');
  const [esAdmin, setEsAdmin] = useState(false);

  const [mensajeError, setMensajeError] = useState('');
  const [resultadoOk, setResultadoOk] = useState(null);

  const capturar = useCallback(() => {
    const foto = webcamRef.current?.getScreenshot();
    if (!foto) return;

    setTodasLasFotos(prev => [...prev, foto]);
    setFotosPosicion(prev => {
      const sig = prev + 1;
      if (sig >= FOTOS_POR_POSICION) {
        setPosicion(pos => {
          const nuevaPos = pos + 1;
          if (nuevaPos >= INSTRUCCIONES.length) {
            clearInterval(intervaloRef.current);
            setEstado(E.FORMULARIO);
          }
          return nuevaPos;
        });
        return 0;
      }
      return sig;
    });
  }, []);

  useEffect(() => {
    if (estado !== E.CAPTURANDO) return;
    intervaloRef.current = setInterval(capturar, INTERVALO_MS);
    return () => clearInterval(intervaloRef.current);
  }, [estado, capturar]);

  const iniciarPreview = () => setEstado(E.PREVIEW);

  const iniciarCaptura = () => setEstado(E.CAPTURANDO);

  const enviar = async () => {
    if (!nombre.trim()) return;
    setEstado(E.ENVIANDO);
    try {
      const data = await registrarUsuario(
        nombre.trim(),
        departamento.trim(),
        todasLasFotos,
        esAdmin
      );
      setResultadoOk(data);
      setEstado(E.LISTO);
    } catch (e) {
      setMensajeError(e.message || 'Error al conectar con el servidor');
      setEstado(E.ERROR);
    }
  };

  const reiniciar = () => {
    clearInterval(intervaloRef.current);
    setEstado(E.INICIO);
    setPosicion(0);
    setFotosPosicion(0);
    setTodasLasFotos([]);
    setNombre('');
    setDepartamento('');
    setEsAdmin(false);
    setMensajeError('');
    setResultadoOk(null);
  };

  const fotosCapturadas = posicion * FOTOS_POR_POSICION + fotosPosicion;
  const totalFotos = INSTRUCCIONES.length * FOTOS_POR_POSICION;
  const progreso = Math.round((fotosCapturadas / totalFotos) * 100);
  const instrActual = INSTRUCCIONES[Math.min(posicion, INSTRUCCIONES.length - 1)];

  /* ── PANTALLA INICIAL ── */
  if (estado === E.INICIO) {
    return (
      <Card sx={{ maxWidth: 420, mx: 'auto', mt: 3, borderRadius: 3, textAlign: 'center' }}>
        <CardContent sx={{ py: 5, px: { xs: 3, sm: 5 } }}>
          <PersonAddIcon sx={{ fontSize: 64, color: 'primary.main', mb: 2, opacity: 0.85 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Registrar Personal
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
            Se capturarán fotos en 6 posiciones distintas para crear el perfil biométrico.
            Colóquese frente a la cámara cuando esté listo.
          </Typography>

          <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" useFlexGap sx={{ mb: 4 }}>
            {INSTRUCCIONES.map((inst) => (
              <Chip key={inst.key} label={`${inst.emoji} ${inst.label}`} size="small" variant="outlined" />
            ))}
          </Stack>

          <Button
            variant="contained"
            size="large"
            fullWidth
            startIcon={<CameraAltIcon />}
            onClick={iniciarPreview}
            sx={{
              py: 1.8,
              borderRadius: 3,
              fontWeight: 700,
              fontSize: '1rem',
              boxShadow: '0 4px 14px rgba(30,136,229,0.35)',
              '&:active': { transform: 'scale(0.98)' },
            }}
          >
            Abrir cámara
          </Button>
        </CardContent>
      </Card>
    );
  }

  /* ── PREVIEW + CAPTURANDO ── */
  if (estado === E.PREVIEW || estado === E.CAPTURANDO) {
    return (
      <Card sx={{ maxWidth: 420, mx: 'auto', mt: 2, borderRadius: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Registrar Personal
          </Typography>

          {/* Cámara */}
          <Box
            sx={{
              borderRadius: 3,
              overflow: 'hidden',
              border: '3px solid',
              borderColor: estado === E.CAPTURANDO ? 'error.main' : 'primary.main',
              transition: 'border-color 0.3s',
              mb: 2,
              position: 'relative',
              height: { xs: '52vw', sm: '280px' },
              bgcolor: '#000',
            }}
          >
            <Webcam
              audio={false}
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              width="100%"
              videoConstraints={{ facingMode: 'user' }}
              style={{ display: 'block', objectFit: 'cover', width: '100%', height: '100%' }}
            />
            {/* Badge "REC" cuando captura */}
            {estado === E.CAPTURANDO && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 12,
                  left: 12,
                  bgcolor: 'error.main',
                  color: '#fff',
                  px: 1.2,
                  py: 0.3,
                  borderRadius: 1,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                }}
              >
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: '#fff',
                    animation: 'pulse 1s infinite',
                    '@keyframes pulse': {
                      '0%, 100%': { opacity: 1 },
                      '50%': { opacity: 0.2 },
                    },
                  }}
                />
                REC
              </Box>
            )}
          </Box>

          {/* Instrucción actual */}
          {instrActual && (
            <Box sx={{ textAlign: 'center', mb: 2, bgcolor: 'grey.50', py: 1.5, borderRadius: 2 }}>
              <Typography variant="h3" sx={{ mb: 0.5 }}>{instrActual.emoji}</Typography>
              <Typography variant="subtitle1" color="primary" fontWeight={700}>
                {estado === E.PREVIEW ? 'Cuando esté listo, presione Iniciar' : instrActual.label}
              </Typography>
              {estado === E.CAPTURANDO && (
                <Typography variant="caption" color="text.secondary">
                  Paso {posicion + 1} de {INSTRUCCIONES.length}
                </Typography>
              )}
            </Box>
          )}

          {/* Barra de progreso — solo al capturar */}
          {estado === E.CAPTURANDO && (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Box sx={{ width: '100%', mr: 1 }}>
                  <LinearProgress
                    variant="determinate"
                    value={progreso}
                    sx={{ height: 10, borderRadius: 5 }}
                  />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 35 }}>
                  {progreso}%
                </Typography>
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2, justifyContent: 'center' }}>
                {INSTRUCCIONES.map((inst, i) => (
                  <Chip
                    key={inst.key}
                    label={inst.label}
                    size="small"
                    color={i < posicion ? 'success' : i === posicion ? 'primary' : 'default'}
                    icon={i < posicion ? <CheckCircleIcon /> : undefined}
                    sx={{ m: 0.5 }}
                  />
                ))}
              </Stack>
            </>
          )}

          {/* Botón principal debajo de la cámara */}
          {estado === E.PREVIEW && (
            <Button
              variant="contained"
              color="error"
              size="large"
              fullWidth
              startIcon={<CameraAltIcon />}
              onClick={iniciarCaptura}
              sx={{
                mt: 1,
                py: 1.8,
                borderRadius: 3,
                fontWeight: 700,
                fontSize: '1rem',
                boxShadow: '0 4px 14px rgba(211,47,47,0.35)',
                '&:active': { transform: 'scale(0.98)' },
              }}
            >
              Iniciar captura
            </Button>
          )}

          {/* Cancelar siempre disponible */}
          <Button
            variant="text"
            color="inherit"
            size="small"
            fullWidth
            onClick={reiniciar}
            sx={{ mt: 1, borderRadius: 2, color: 'text.secondary' }}
          >
            Cancelar
          </Button>
        </CardContent>
      </Card>
    );
  }

  /* ── FORMULARIO ── */
  if (estado === E.FORMULARIO) {
    return (
      <Card sx={{ maxWidth: 450, mx: 'auto', mt: 3, borderRadius: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
          <Typography variant="h5" fontWeight={700} gutterBottom>¡Captura Completa!</Typography>
          <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
            {todasLasFotos.length} fotos procesadas correctamente.
          </Alert>
          <Stack spacing={3}>
            <TextField
              label="Nombre Completo"
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              fullWidth autoFocus required
            />
            <TextField
              label="Departamento o Cargo"
              value={departamento}
              onChange={e => setDepartamento(e.target.value)}
              fullWidth
            />

            <Box sx={{ bgcolor: 'secondary.50', p: 2, borderRadius: 2, border: '1px solid', borderColor: 'secondary.200' }}>
              <FormControlLabel
                control={<Switch color="secondary" checked={esAdmin} onChange={e => setEsAdmin(e.target.checked)} />}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <AdminIcon color="secondary" sx={{ mr: 1 }} />
                    <Typography fontWeight={700} color="secondary.dark">Asignar privilegios de Admin</Typography>
                  </Box>
                }
              />
              {esAdmin && (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1, ml: 4 }}>
                  Este usuario podrá acceder a la configuración del sistema usando su rostro.
                </Typography>
              )}
            </Box>

            <Divider />

            <Button
              variant="contained"
              size="large"
              onClick={enviar}
              disabled={!nombre.trim()}
              fullWidth
              sx={{ py: 1.5, borderRadius: 2 }}
            >
              Guardar Usuario en Base de Datos
            </Button>
            <Button variant="outlined" color="inherit" onClick={reiniciar} sx={{ borderRadius: 2 }}>
              Descartar y Repetir Captura
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  /* ── ENVIANDO ── */
  if (estado === E.ENVIANDO) {
    return (
      <Card sx={{ maxWidth: 400, mx: 'auto', mt: 5, borderRadius: 3, textAlign: 'center' }}>
        <CardContent sx={{ py: 6 }}>
          <CircularProgress size={60} sx={{ mb: 3 }} />
          <Typography variant="h6" fontWeight={700}>Codificando Identidad...</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            YuNet y SFace están extrayendo los patrones biométricos.
          </Typography>
        </CardContent>
      </Card>
    );
  }

  /* ── LISTO ── */
  if (estado === E.LISTO) {
    return (
      <Card sx={{ maxWidth: 450, mx: 'auto', mt: 4, borderRadius: 3, textAlign: 'center' }}>
        <CardContent sx={{ py: 5 }}>
          <CheckCircleIcon color="success" sx={{ fontSize: 72, mb: 2 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>Registro Exitoso</Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>{resultadoOk?.mensaje}</Typography>
          <Button variant="contained" size="large" onClick={reiniciar} fullWidth sx={{ py: 1.5, borderRadius: 2 }}>
            Registrar a otra persona
          </Button>
        </CardContent>
      </Card>
    );
  }

  /* ── ERROR ── */
  return (
    <Card sx={{ maxWidth: 450, mx: 'auto', mt: 4, borderRadius: 3 }}>
      <CardContent>
        <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>{mensajeError}</Alert>
        <Button variant="contained" color="error" onClick={reiniciar} fullWidth sx={{ py: 1.5, borderRadius: 2 }}>
          Volver a Intentar
        </Button>
      </CardContent>
    </Card>
  );
}