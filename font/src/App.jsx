import { useState, useRef, useEffect } from 'react';
import Webcam from 'react-webcam';
import {
  AppBar, Toolbar, Typography, Tabs, Tab, Box, Container, Card, CardContent,
  Alert, Button, CircularProgress, ThemeProvider, createTheme, CssBaseline,
  TextField
} from '@mui/material';
import {
  CameraAlt as CameraAltIcon,
  PersonAdd as PersonAddIcon,
  People as PeopleIcon,
  History as HistoryIcon,
  AdminPanelSettings as AdminIcon,
  Lock as LockIcon,
} from '@mui/icons-material';

import { adminLoginFacial, getUsuarios } from './api/postgrest.js';
import Reconocimiento from './components/Reconocimiento.jsx';
import Registro from './components/Registro.jsx';
import Usuarios from './components/Usuarios.jsx';
import Logs from './components/Logs.jsx';

const theme = createTheme({
  palette: {
    primary: { main: '#1e88e5' },
    secondary: { main: '#7b1fa2' },
    background: { default: '#f4f6f8' },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
          border: '1px solid #e0e0e0',
        }
      }
    }
  }
});

export default function App() {
  const [tab, setTab] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cargandoAdmin, setCargandoAdmin] = useState(false);
  const [errorAdmin, setErrorAdmin] = useState('');
  const [hayAdmins, setHayAdmins] = useState(true);
  const [verificandoAdmins, setVerificandoAdmins] = useState(true);
  const [passwordAdmin, setPasswordAdmin] = useState('');

  const webcamRef = useRef(null);

  useEffect(() => {
    const verificarAdmins = async () => {
      try {
        const usuarios = await getUsuarios();
        const admins = usuarios.filter(u => u.admin === true || u.admin === 1);
        setHayAdmins(admins.length > 0);
      } catch {
        setHayAdmins(false);
      } finally {
        setVerificandoAdmins(false);
      }
    };
    verificarAdmins();
  }, []);

  const manejarCambioTab = (_, nuevoValor) => setTab(nuevoValor);

  const autenticarAdministrador = async () => {
    if (cargandoAdmin) return;
    setCargandoAdmin(true);
    setErrorAdmin('');
    const foto = webcamRef.current?.getScreenshot();

    if (!foto) {
      setErrorAdmin('No se pudo capturar la imagen de la cámara.');
      setCargandoAdmin(false);
      return;
    }

    try {
      const data = await adminLoginFacial(foto);
      if (data.autenticado) setIsAdmin(true);
      else setErrorAdmin(data.mensaje || 'Rostro no reconocido como Administrador.');
    } catch {
      setErrorAdmin('Error de conexión con el servidor.');
    } finally {
      setCargandoAdmin(false);
    }
  };

  const loginConPassword = () => {
    if (passwordAdmin === 'admin123') {
      setIsAdmin(true);
      setErrorAdmin('');
      setPasswordAdmin('');
    } else {
      setErrorAdmin('Contraseña incorrecta');
    }
  };

  const cerrarSesionAdmin = () => {
    setIsAdmin(false);
    setTab(0);
  };

  const pestañaProtegida = tab === 1 || tab === 2 || tab === 3;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh', pb: 4 }}>
        <AppBar position="sticky" color={isAdmin ? "secondary" : "primary"} elevation={1}>
          <Toolbar>
            <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 'bold', fontSize: { xs: '1rem', sm: '1.25rem' } }}>
              Acceso Facial {isAdmin && " (Admin)"}
            </Typography>
            {isAdmin && (
              <Button color="inherit" variant="outlined" size="small" onClick={cerrarSesionAdmin} sx={{ borderRadius: 2 }}>
                Salir
              </Button>
            )}
          </Toolbar>
        </AppBar>

        <Box sx={{ bgcolor: 'white', borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={tab}
            onChange={manejarCambioTab}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            sx={{ '& .MuiTab-root': { minHeight: 64 } }}
          >
            <Tab icon={<CameraAltIcon />} iconPosition="start" label="Marcador" />
            <Tab icon={<PersonAddIcon />} iconPosition="start" label="Registrar" />
            <Tab icon={<PeopleIcon />} iconPosition="start" label="Usuarios" />
            <Tab icon={<HistoryIcon />} iconPosition="start" label="Logs" />
          </Tabs>
        </Box>

        <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 }, px: { xs: 1, sm: 2, md: 3 } }}>
          {tab === 0 && <Reconocimiento />}

          {pestañaProtegida && verificandoAdmins && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          )}

          {/* Sin admins → contraseña maestra */}
          {pestañaProtegida && !verificandoAdmins && !hayAdmins && !isAdmin && (
            <Card sx={{ maxWidth: 400, mx: 'auto', mt: 2, textAlign: 'center' }}>
              <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
                <LockIcon sx={{ fontSize: 48, color: 'warning.main', mb: 1 }} />
                <Typography variant="h6" fontWeight="bold" gutterBottom>
                  Sin Administrador
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                  No hay administradores registrados en el sistema.
                  Ingrese la contraseña maestra para acceder.
                </Typography>

                <TextField
                  label="Contraseña maestra"
                  type="password"
                  value={passwordAdmin}
                  onChange={e => setPasswordAdmin(e.target.value)}
                  fullWidth
                  sx={{ mb: 2 }}
                  onKeyDown={e => e.key === 'Enter' && loginConPassword()}
                />

                {errorAdmin && (
                  <Alert severity="error" sx={{ mb: 2, textAlign: 'left', borderRadius: 2 }}>
                    {errorAdmin}
                  </Alert>
                )}

                <Button
                  variant="contained"
                  color="warning"
                  fullWidth
                  size="large"
                  onClick={loginConPassword}
                  sx={{ py: 1.5, fontWeight: 700 }}
                >
                  Acceder
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Con admins → validación facial */}
          {pestañaProtegida && !verificandoAdmins && hayAdmins && !isAdmin && (
            <Card sx={{ maxWidth: 400, mx: 'auto', mt: 2, textAlign: 'center', borderColor: 'secondary.main', borderWidth: 2 }}>
              <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
                <AdminIcon sx={{ fontSize: 48, color: 'secondary.main', mb: 1 }} />
                <Typography variant="h6" fontWeight="bold" gutterBottom>Área Restringida</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Mire a la cámara para validar sus privilegios de Administrador.
                </Typography>

                {/* Cámara con altura controlada igual que Reconocimiento */}
                <Box
                  sx={{
                    borderRadius: 3,
                    overflow: 'hidden',
                    border: '2px solid',
                    borderColor: 'secondary.main',
                    mb: 2,
                    height: { xs: '52vw', sm: '260px' },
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
                </Box>

                {errorAdmin && (
                  <Alert severity="error" sx={{ mb: 2, textAlign: 'left', borderRadius: 2 }}>
                    {errorAdmin}
                  </Alert>
                )}

                {/* span wrapper evita el warning de MUI Tooltip con disabled button */}
                <span style={{ display: 'block', width: '100%' }}>
                  <Button
                    variant="contained"
                    color="secondary"
                    fullWidth
                    size="large"
                    disabled={cargandoAdmin}
                    onClick={autenticarAdministrador}
                    sx={{ py: 1.5 }}
                  >
                    {cargandoAdmin
                      ? <CircularProgress size={24} color="inherit" />
                      : 'Verificar Rostro'}
                  </Button>
                </span>
              </CardContent>
            </Card>
          )}

          {/* Admin autenticado */}
          {pestañaProtegida && !verificandoAdmins && isAdmin && (
            <Box sx={{ animation: 'fadeIn 0.5s' }}>
              {tab === 1 && <Registro />}
              {tab === 2 && <Usuarios />}
              {tab === 3 && <Logs />}
            </Box>
          )}
        </Container>
      </Box>
    </ThemeProvider>
  );
}