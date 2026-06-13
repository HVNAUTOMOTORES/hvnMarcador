import { useEffect, useState } from 'react';
import {
  Card, CardContent, Typography, IconButton,
  CircularProgress, Alert, Chip, Tooltip, Box, Avatar, Divider
} from '@mui/material';
import {
  Delete as DeleteIcon,
  AdminPanelSettings as AdminIcon,
  Person as PersonIcon,
  Refresh as RefreshIcon,
  Badge as BadgeIcon,
  CalendarToday as CalendarIcon,
} from '@mui/icons-material';
import { getUsuarios, deleteUsuario } from '../api/postgrest.js';

function iniciales(nombre = '') {
  return nombre
    .trim()
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function UserCard({ u, onEliminar }) {
  const esAdmin = u.admin === 1 || u.admin === true;

  return (
    <Card
      sx={{
        borderRadius: 3,
        border: '1px solid',
        borderColor: esAdmin ? 'secondary.200' : 'grey.200',
        boxShadow: 'none',
        transition: 'box-shadow 0.2s',
        '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' },
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        {/* Cabecera: avatar + nombre + rol */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
          <Avatar
            sx={{
              bgcolor: esAdmin ? 'secondary.main' : 'primary.main',
              width: 44,
              height: 44,
              fontSize: '0.9rem',
              fontWeight: 700,
            }}
          >
            {iniciales(u.name)}
          </Avatar>

          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
              <Typography
                variant="subtitle1"
                fontWeight={700}
                noWrap
                sx={{ maxWidth: 180 }}
              >
                {u.name}
              </Typography>
              {esAdmin && (
                <Tooltip title="Administrador">
                  <AdminIcon color="secondary" sx={{ fontSize: 18 }} />
                </Tooltip>
              )}
            </Box>
            <Chip
              label={u.department || 'Sin departamento'}
              size="small"
              color={esAdmin ? 'secondary' : 'default'}
              variant={esAdmin ? 'outlined' : 'filled'}
              sx={{ fontSize: '0.72rem', height: 22 }}
            />
          </Box>

          {/* Botón eliminar */}
          <Tooltip title="Eliminar usuario">
            <IconButton
              color="error"
              size="small"
              onClick={() => onEliminar(u.id, u.name)}
              sx={{
                border: '1px solid',
                borderColor: 'error.light',
                borderRadius: 2,
                '&:hover': { bgcolor: 'error.50' },
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        <Divider sx={{ my: 1 }} />

        {/* Metadata: ID y fecha */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <BadgeIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
            <Typography variant="caption" color="text.secondary">
              ID {u.id}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <CalendarIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
            <Typography variant="caption" color="text.secondary">
              {new Date(u.created_at).toLocaleDateString('es-PY')}
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = async () => {
    setCargando(true);
    setError('');
    try {
      const data = await getUsuarios();
      setUsuarios(data);
    } catch {
      setError('No se pudo conectar con la API. ¿Está corriendo el servidor Python?');
    } finally {
      setCargando(false);
    }
  };

  const eliminar = async (id, nombre) => {
    if (!confirm(`¿Eliminar a ${nombre}? Se borrarán también sus embeddings.`)) return;
    try {
      await deleteUsuario(id);
      cargar();
    } catch (e) {
      setError(`Error al eliminar: ${e.message}`);
    }
  };

  useEffect(() => { cargar(); }, []);

  return (
    <Box sx={{ mt: 2 }}>
      {/* Encabezado */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonIcon color="primary" />
          <Typography variant="h6" fontWeight={700}>
            Usuarios registrados
          </Typography>
          {!cargando && (
            <Chip
              label={usuarios.length}
              size="small"
              color="primary"
              sx={{ fontWeight: 700, height: 22 }}
            />
          )}
        </Box>
        <Tooltip title="Recargar">
          <span>
            <IconButton size="small" onClick={cargar} disabled={cargando}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
          {error}
        </Alert>
      )}

      {cargando ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : usuarios.length === 0 ? (
        <Box
          sx={{
            textAlign: 'center',
            py: 6,
            color: 'text.secondary',
            bgcolor: 'grey.50',
            borderRadius: 3,
            border: '1px dashed',
            borderColor: 'grey.300',
          }}
        >
          <PersonIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
          <Typography variant="body2">No hay usuarios registrados</Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {usuarios.map((u) => (
            <UserCard key={u.id} u={u} onEliminar={eliminar} />
          ))}
        </Box>
      )}
    </Box>
  );
}