import { useRef, useState } from 'react';
import Webcam from 'react-webcam';
import {
  Button, Card, CardContent, Typography,
  CircularProgress, Alert, Box, Chip
} from '@mui/material';
import { CameraAlt as CameraAltIcon, CheckCircle as CheckCircleIcon, Cancel as CancelIcon } from '@mui/icons-material';
import { reconocer } from '../api/postgrest.js';

export default function Reconocimiento() {
  const webcamRef = useRef(null);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');

  const identificar = async () => {
    setCargando(true);
    setResultado(null);
    setError('');

    const imagen = webcamRef.current?.getScreenshot();
    if (!imagen) {
      setError('No se pudo capturar imagen de la cámara');
      setCargando(false);
      return;
    }

    try {
      const data = await reconocer(imagen);
      setResultado(data);
    } catch (e) {
      setError(e.message || 'Error al conectar con el servidor');
    } finally {
      setCargando(false);
    }
  };

  const conocido = resultado?.conocido;

  return (
    <Box sx={{ maxWidth: 420, mx: 'auto', mt: { xs: 1, md: 3 } }}>
      {/* Cámara sin card wrapper — limpia y prominente */}
      <Box
        sx={{
          borderRadius: 4,
          overflow: 'hidden',
          border: '3px solid',
          borderColor: cargando
            ? 'warning.main'
            : conocido === true
              ? 'success.main'
              : conocido === false
                ? 'error.main'
                : 'primary.main',
          transition: 'border-color 0.4s ease',
          bgcolor: '#000',
          position: 'relative',
        }}
      >
        <Webcam
          audio={false}
          ref={webcamRef}
          screenshotFormat="image/jpeg"
          width="100%"
          videoConstraints={{ facingMode: 'user' }}
          style={{ display: 'block', objectFit: 'cover', aspectRatio: '3/4', maxHeight: '42vh' }}
        />

        {/* Overlay sutil mientras analiza */}
        {cargando && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              bgcolor: 'rgba(0,0,0,0.35)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1.5,
            }}
          >
            <CircularProgress size={52} sx={{ color: '#fff' }} />
            <Typography variant="body2" sx={{ color: '#fff', fontWeight: 600, letterSpacing: 1 }}>
              Analizando...
            </Typography>
          </Box>
        )}
      </Box>

      {/* Botón debajo de la cámara */}
      <Button
        variant="contained"
        size="large"
        fullWidth
        sx={{
          mt: 2,
          py: 1.8,
          borderRadius: 3,
          fontSize: '1rem',
          fontWeight: 700,
          letterSpacing: 0.5,
          boxShadow: '0 4px 14px rgba(30, 136, 229, 0.4)',
          transition: 'all 0.2s ease',
          '&:active': { transform: 'scale(0.98)', boxShadow: 'none' },
        }}
        startIcon={<CameraAltIcon />}
        onClick={identificar}
        disabled={cargando}
      >
        Identificar
      </Button>

      {/* Resultado */}
      {error && (
        <Alert
          severity="error"
          sx={{ mt: 2, borderRadius: 3 }}
          icon={<CancelIcon />}
        >
          {error}
        </Alert>
      )}

      {resultado && !error && (
        <Card
          sx={{
            mt: 2,
            borderRadius: 3,
            border: '2px solid',
            borderColor: conocido ? 'success.main' : 'error.main',
            bgcolor: conocido ? 'success.50' : 'error.50',
            boxShadow: 'none',
          }}
        >
          <CardContent sx={{ p: 2.5 }}>
            {conocido ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircleIcon color="success" />
                  <Typography variant="subtitle1" fontWeight={700} color="success.dark">
                    Acceso concedido
                  </Typography>
                </Box>
                <Typography variant="h6" fontWeight={700}>
                  {resultado.nombre}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {resultado.departamento}
                </Typography>
                <Chip
                  label={`Confianza: ${resultado.confianza}%`}
                  size="small"
                  color="success"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start', fontWeight: 700 }}
                />
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CancelIcon color="error" />
                <Typography variant="subtitle1" fontWeight={700} color="error.dark">
                  {resultado.mensaje}
                </Typography>
              </Box>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}