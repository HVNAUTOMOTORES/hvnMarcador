import { useEffect, useState } from 'react';
import {
  Card, CardContent, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, CircularProgress,
  Alert, Box, Button, TextField, Stack
} from '@mui/material';
import {
  Search as SearchIcon,
  FilterList as FilterIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { getLogs } from '../api/postgrest.js';

const colorEstado = (status) => {
  if (status === 'granted') return 'success';
  if (status === 'denied') return 'error';
  if (status === 'no_face') return 'warning';
  if (status === 'multiple_faces') return 'warning';
  return 'default';
};

const labelEstado = (status) => {
  if (status === 'granted') return 'Concedido';
  if (status === 'denied') return 'Denegado';
  if (status === 'no_face') return 'Sin rostro';
  if (status === 'multiple_faces') return 'Múltiples';
  return status;
};

// Fecha de hoy en formato YYYY-MM-DD para el valor por defecto
const hoy = () => new Date().toISOString().split('T')[0];

// Fecha de hace 7 días
const hace7Dias = () => {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString().split('T')[0];
};

export default function Logs() {
  const [todos, setTodos] = useState([]);   // todos los logs cargados
  const [filtrados, setFiltrados] = useState([]);   // resultado del filtro
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const [desde, setDesde] = useState(hace7Dias());
  const [hasta, setHasta] = useState(hoy());

  const cargar = () => {
    setCargando(true);
    setError('');
    getLogs(500)
      .then(data => {
        setTodos(data);
        aplicarFiltro(data, desde, hasta);
      })
      .catch(e => setError(e.message))
      .finally(() => setCargando(false));
  };

  const aplicarFiltro = (data = todos, d = desde, h = hasta) => {
    if (!d && !h) {
      setFiltrados(data);
      return;
    }
    const desde_ = d ? new Date(d + 'T00:00:00') : null;
    const hasta_ = h ? new Date(h + 'T23:59:59') : null;
    setFiltrados(
      data.filter(log => {
        const t = new Date(log.timestamp);
        if (desde_ && t < desde_) return false;
        if (hasta_ && t > hasta_) return false;
        return true;
      })
    );
  };

  const buscar = () => aplicarFiltro(todos, desde, hasta);

  const limpiar = () => {
    setDesde(hace7Dias());
    setHasta(hoy());
    aplicarFiltro(todos, hace7Dias(), hoy());
  };

  useEffect(() => { cargar(); }, []); // eslint-disable-line

  return (
    <Card sx={{ mt: 3, borderRadius: 2, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>

        {/* Encabezado */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FilterIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              Historial de Accesos
            </Typography>
            {!cargando && (
              <Chip
                label={`${filtrados.length} registros`}
                size="small"
                color="primary"
                sx={{ fontWeight: 700, height: 22 }}
              />
            )}
          </Box>
          <Button
            size="small"
            startIcon={<RefreshIcon />}
            onClick={cargar}
            disabled={cargando}
            sx={{ borderRadius: 2 }}
          >
            Recargar
          </Button>
        </Box>

        {/* Filtros */}
        <Box
          sx={{
            bgcolor: 'grey.50',
            border: '1px solid',
            borderColor: 'grey.200',
            borderRadius: 2,
            p: { xs: 1.5, sm: 2 },
            mb: 2,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            alignItems={{ xs: 'stretch', sm: 'flex-end' }}
          >
            <TextField
              label="Desde"
              type="date"
              value={desde}
              onChange={e => setDesde(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
              sx={{ flex: 1 }}
            />
            <TextField
              label="Hasta"
              type="date"
              value={hasta}
              onChange={e => setHasta(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
              sx={{ flex: 1 }}
            />
            <Stack direction="row" spacing={1}>
              <Button
                variant="contained"
                startIcon={<SearchIcon />}
                onClick={buscar}
                disabled={cargando}
                sx={{ borderRadius: 2, fontWeight: 700, whiteSpace: 'nowrap' }}
              >
                Buscar
              </Button>
              <Button
                variant="outlined"
                color="inherit"
                onClick={limpiar}
                disabled={cargando}
                sx={{ borderRadius: 2, color: 'text.secondary', whiteSpace: 'nowrap' }}
              >
                7 días
              </Button>
            </Stack>
          </Stack>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

        {cargando ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer
            component={Paper}
            elevation={0}
            sx={{ border: '1px solid #e0e0e0', borderRadius: 2, overflowX: 'auto' }}
          >
            <Table size="small" sx={{ minWidth: 600 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: 'grey.50' }}>
                  <TableCell><b>Fecha y Hora</b></TableCell>
                  <TableCell><b>Usuario</b></TableCell>
                  <TableCell><b>Departamento</b></TableCell>
                  <TableCell><b>Confianza</b></TableCell>
                  <TableCell align="right"><b>Estado</b></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtrados.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ color: 'text.secondary', py: 5 }}>
                      No hay registros en el período seleccionado.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtrados.map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell sx={{ fontSize: 13, color: 'text.secondary', whiteSpace: 'nowrap' }}>
                        {new Date(log.timestamp).toLocaleString('es-PY')}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{log.user_name || '—'}</TableCell>
                      <TableCell>{log.department || '—'}</TableCell>
                      <TableCell>
                        {log.confidence > 0 ? (
                          <Typography variant="body2" fontWeight="bold" color="text.secondary">
                            {Number(log.confidence).toFixed(1)}%
                          </Typography>
                        ) : '—'}
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          label={labelEstado(log.status)}
                          color={colorEstado(log.status)}
                          size="small"
                          sx={{ fontWeight: 'bold' }}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </CardContent>
    </Card>
  );
}