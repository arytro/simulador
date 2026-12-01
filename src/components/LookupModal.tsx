import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import {
  ACUERDOS_COMERCIALES,
  ADMINISTRACIONES_ADUANA,
  CERTIFICADOS_ORIGEN_CATALOGO,
  CODIGOS_SA_CATALOGO,
  COMPRADORES_CATALOGO,
  EXPORTADORES_CATALOGO,
  PAISES_CATALOGO,
  PRODUCTOS_CATALOGO,
  PUERTOS_CATALOGO,
  REGIMENES_ADUANEROS,
  TRANSPORTISTAS_CATALOGO,
} from '../data/catalogs';
import { DeclaracionDUA } from '../types/siga';

export type LookupKind =
  | 'admin'
  | 'deposito'
  | 'puerto'
  | 'pais-destino'
  | 'pais-transportista'
  | 'pais-origen'
  | 'transportista'
  | 'exportador'
  | 'comprador'
  | 'regimen'
  | 'acuerdo'
  | 'codigo-sa'
  | 'producto'
  | 'certificado-origen'
  | 'formulario-referencia';

interface LookupModalProps {
  kind: LookupKind | null;
  onClose: () => void;
  onSelect: (item: unknown) => void;
  filterSA?: string;
  duas?: DeclaracionDUA[];
}

const CUSTOM_CATALOG_KEY = 'siga_custom_catalogs_v1';

interface CustomCatalogStore {
  admin: typeof ADMINISTRACIONES_ADUANA;
  puerto: typeof PUERTOS_CATALOGO;
  pais: typeof PAISES_CATALOGO;
  transportista: typeof TRANSPORTISTAS_CATALOGO;
  exportador: typeof EXPORTADORES_CATALOGO;
  comprador: typeof COMPRADORES_CATALOGO;
  regimen: typeof REGIMENES_ADUANEROS;
  acuerdo: typeof ACUERDOS_COMERCIALES;
  codigoSa: typeof CODIGOS_SA_CATALOGO;
  producto: typeof PRODUCTOS_CATALOGO;
  certificado: typeof CERTIFICADOS_ORIGEN_CATALOGO;
}

const EMPTY_CUSTOM_STORE: CustomCatalogStore = {
  admin: [],
  puerto: [],
  pais: [],
  transportista: [],
  exportador: [],
  comprador: [],
  regimen: [],
  acuerdo: [],
  codigoSa: [],
  producto: [],
  certificado: [],
};

function loadCustomStore(): CustomCatalogStore {
  try {
    const raw = localStorage.getItem(CUSTOM_CATALOG_KEY);
    if (raw) {
      return { ...EMPTY_CUSTOM_STORE, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return EMPTY_CUSTOM_STORE;
}

const TITLES: Record<LookupKind, string> = {
  admin: 'Búsqueda de Aduanas',
  deposito: '[wcIC050104] Buscar Información de Depósito / Destinatario',
  puerto: 'Buscar Información de Puerto',
  'pais-destino': 'Buscar País de Destino',
  'pais-transportista': 'Buscar Nacionalidad de Empresa Transportista',
  'pais-origen': 'Buscar País de Origen',
  transportista: 'Buscar Información de Empresa Transportista',
  exportador: 'Buscar Información de Exportador',
  comprador: 'Búsqueda Comprador',
  regimen: 'Buscar Información de Régimen',
  acuerdo: 'Buscar Información de Acuerdo Comercial',
  'codigo-sa': '[wcIC050113] Buscar Información Código de S.A.',
  producto: 'Buscar Información de Producto',
  'certificado-origen': '[wcIC050118] Buscar Información Certificado de Origen',
  'formulario-referencia': 'Buscar Formulario de Referencia (DUA Presentadas)',
};

export const LookupModal: React.FC<LookupModalProps> = ({
  kind,
  onClose,
  onSelect,
  filterSA,
  duas = [],
}) => {
  const [query, setQuery] = useState('');
  const [customStore, setCustomStore] = useState<CustomCatalogStore>(() => loadCustomStore());
  const [showAddForm, setShowAddForm] = useState(false);

  // Generic quick-create fields
  const [newNombre, setNewNombre] = useState('');
  const [newCodigo, setNewCodigo] = useState('');
  const [newExtra1, setNewExtra1] = useState('');
  const [newExtra2, setNewExtra2] = useState('');

  useEffect(() => {
    setQuery('');
    setShowAddForm(false);
    setNewNombre('');
    setNewCodigo('');
    setNewExtra1('');
    setNewExtra2('');
  }, [kind]);

  const persistStore = (next: CustomCatalogStore) => {
    setCustomStore(next);
    try {
      localStorage.setItem(CUSTOM_CATALOG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!kind) return [];
    switch (kind) {
      case 'admin':
        return [...customStore.admin, ...ADMINISTRACIONES_ADUANA].filter(
          (a) =>
            a.codigo.toLowerCase().includes(q) ||
            a.nombre.toLowerCase().includes(q) ||
            a.localizacion.toLowerCase().includes(q)
        );
      case 'deposito':
      case 'puerto':
        return [...customStore.puerto, ...PUERTOS_CATALOGO].filter(
          (p) =>
            p.codigoPuerto.toLowerCase().includes(q) ||
            p.nombrePuerto.toLowerCase().includes(q) ||
            p.tipoPuertoUso.toLowerCase().includes(q)
        );
      case 'pais-destino':
      case 'pais-transportista':
      case 'pais-origen':
        return [...customStore.pais, ...PAISES_CATALOGO].filter(
          (p) =>
            p.codigo.toLowerCase().includes(q) ||
            p.nombre.toLowerCase().includes(q) ||
            p.iso2.toLowerCase().includes(q)
        );
      case 'transportista':
        return [...customStore.transportista, ...TRANSPORTISTAS_CATALOGO].filter(
          (t) =>
            t.nombre.toLowerCase().includes(q) ||
            t.codigo.toLowerCase().includes(q) ||
            t.documentoNumero.toLowerCase().includes(q)
        );
      case 'exportador':
        return [...customStore.exportador, ...EXPORTADORES_CATALOGO].filter(
          (e) =>
            e.nombre.toLowerCase().includes(q) ||
            e.documentoNumero.toLowerCase().includes(q) ||
            e.ciudad.toLowerCase().includes(q)
        );
      case 'comprador':
        return [...customStore.comprador, ...COMPRADORES_CATALOGO].filter(
          (c) =>
            c.nombre.toLowerCase().includes(q) ||
            c.documentoNumero.toLowerCase().includes(q) ||
            c.nacionalidadNombre.toLowerCase().includes(q)
        );
      case 'regimen':
        return [...customStore.regimen, ...REGIMENES_ADUANEROS].filter(
          (r) =>
            r.codigo.toLowerCase().includes(q) ||
            r.nombre.toLowerCase().includes(q)
        );
      case 'acuerdo':
        return [...customStore.acuerdo, ...ACUERDOS_COMERCIALES].filter(
          (a) =>
            a.codigo.toLowerCase().includes(q) ||
            a.nombre.toLowerCase().includes(q)
        );
      case 'codigo-sa':
        return [...customStore.codigoSa, ...CODIGOS_SA_CATALOGO].filter(
          (s) =>
            s.codigo.toLowerCase().includes(q) ||
            s.categoria.toLowerCase().includes(q) ||
            s.subCategoria.toLowerCase().includes(q)
        );
      case 'producto':
        return [...customStore.producto, ...PRODUCTOS_CATALOGO].filter((p) => {
          const saMatch =
            !filterSA ||
            p.codigoSA.startsWith(filterSA.slice(0, 4)) ||
            customStore.producto.some((cp) => cp.codigoProducto === p.codigoProducto);
          const qMatch =
            !q ||
            p.nombreProducto.toLowerCase().includes(q) ||
            p.codigoProducto.toLowerCase().includes(q) ||
            p.codigoSA.toLowerCase().includes(q);
          return saMatch && qMatch;
        });
      case 'certificado-origen':
        return [...customStore.certificado, ...CERTIFICADOS_ORIGEN_CATALOGO].filter(
          (c) =>
            c.noCertificado.toLowerCase().includes(q) ||
            c.codigoSA.toLowerCase().includes(q) ||
            c.acuerdoNombre.toLowerCase().includes(q)
        );
      case 'formulario-referencia':
        return duas
          .filter((d) => d.estado !== 'Temporal')
          .filter(
            (d) =>
              d.noDeclaracion.toLowerCase().includes(q) ||
              d.exportadorNombre.toLowerCase().includes(q) ||
              d.adminNombre.toLowerCase().includes(q)
          );
      default:
        return [];
    }
  }, [kind, query, filterSA, duas, customStore]);

  if (!kind) return null;

  const canAddNew = kind !== 'formulario-referencia';

  const openAddWithQuery = () => {
    setShowAddForm(true);
    if (query.trim() && !newNombre) {
      setNewNombre(query.trim().toUpperCase());
    }
  };

  const handleSaveNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    const nombreVal = newNombre.trim().toUpperCase();
    if (!nombreVal) return;
    const codeSuffix = String(Date.now()).slice(-4);
    let created: any;

    switch (kind) {
      case 'admin': {
        created = {
          codigo: newCodigo.trim() || `19${codeSuffix.slice(-3)}`,
          nombre: nombreVal,
          localizacion: newExtra1.trim().toUpperCase() || nombreVal,
          tipo: 'Marítima' as const,
          puertoDefault: 'DOSDQ',
        };
        persistStore({ ...customStore, admin: [created, ...customStore.admin] });
        break;
      }
      case 'deposito':
      case 'puerto': {
        const cod = (newCodigo.trim() || `DO${codeSuffix.slice(-3)}`).toUpperCase();
        created = {
          tipoPuertoUso: (newExtra1.trim() as any) || 'Terminal Marítimo',
          codigoPuerto: cod,
          nombrePuerto: nombreVal,
          codigoInternacional: cod,
          nombreInternacional: nombreVal,
          paisCodigo: '214',
          paisNombre: 'REPÚBLICA DOMINICANA',
        };
        persistStore({ ...customStore, puerto: [created, ...customStore.puerto] });
        break;
      }
      case 'pais-destino':
      case 'pais-transportista':
      case 'pais-origen': {
        created = {
          codigo: newCodigo.trim() || codeSuffix.slice(-3),
          nombre: nombreVal,
          iso2: (newExtra1.trim() || nombreVal.slice(0, 2)).toUpperCase(),
        };
        persistStore({ ...customStore, pais: [created, ...customStore.pais] });
        break;
      }
      case 'transportista': {
        created = {
          codigo: (newCodigo.trim() || `TRS${codeSuffix}`).toUpperCase(),
          tipo: 'Naviera / Transportista',
          documentoTipo: 'RNC' as const,
          documentoNumero: newExtra1.trim() || '130000018',
          nombre: nombreVal,
          certificaciones: newExtra2.trim().toUpperCase() || 'REGISTRO DGA',
          nacionalidadCodigo: '214',
          nacionalidadNombre: 'REPÚBLICA DOMINICANA',
          medioDefault: '[HR32-1] MARÍTIMAS',
        };
        persistStore({ ...customStore, transportista: [created, ...customStore.transportista] });
        break;
      }
      case 'exportador': {
        created = {
          codigo: `EXP-${codeSuffix}`,
          tipo: 'Export Company',
          documentoTipo: 'RNC' as const,
          documentoNumero: newCodigo.trim() || '130000018',
          nombre: nombreVal,
          certificaciones: 'REGISTRO DGA',
          direccion: newExtra1.trim().toUpperCase() || 'SANTO DOMINGO, REPÚBLICA DOMINICANA',
          ciudad: 'SANTO DOMINGO',
          zona: 'DISTRITO NACIONAL',
          telefono: newExtra2.trim() || '809-555-0100',
          fax: '',
          email: 'contacto@empresa.com.do',
          paisCodigo: '214',
          paisNombre: 'REPÚBLICA DOMINICANA',
        };
        persistStore({ ...customStore, exportador: [created, ...customStore.exportador] });
        break;
      }
      case 'comprador': {
        created = {
          codigo: `CMP-${codeSuffix}`,
          tipo: 'Empresa Compradora',
          documentoTipo: 'TID' as const,
          documentoNumero: newCodigo.trim() || `TID-${codeSuffix}`,
          nombre: nombreVal,
          certificaciones: 'IMPORTADOR',
          nacionalidadCodigo: '840',
          nacionalidadNombre: newExtra1.trim().toUpperCase() || 'ESTADOS UNIDOS',
          direccion: newExtra2.trim().toUpperCase() || 'EXTRANJERO',
          email: 'imports@buyer.com',
        };
        persistStore({ ...customStore, comprador: [created, ...customStore.comprador] });
        break;
      }
      case 'regimen': {
        created = {
          codigo: newCodigo.trim() || codeSuffix.slice(-2),
          nombre: nombreVal,
          descripcion: newExtra1.trim() || 'Régimen aduanero personalizado.',
        };
        persistStore({ ...customStore, regimen: [created, ...customStore.regimen] });
        break;
      }
      case 'acuerdo': {
        created = {
          codigo: newCodigo.trim() || codeSuffix.slice(-2),
          nombre: nombreVal,
          descripcion: newExtra1.trim() || 'Acuerdo comercial personalizado.',
        };
        persistStore({ ...customStore, acuerdo: [created, ...customStore.acuerdo] });
        break;
      }
      case 'codigo-sa': {
        created = {
          codigo: newCodigo.trim() || `9999.${codeSuffix.slice(-2)}.00`,
          categoria: nombreVal,
          subCategoria: newExtra1.trim() || 'Partida agregada por usuario',
          unidadDefault: newExtra2.trim() || 'Unidades',
        };
        persistStore({ ...customStore, codigoSa: [created, ...customStore.codigoSa] });
        break;
      }
      case 'producto': {
        created = {
          codigoProducto: (newCodigo.trim() || `PRT-${codeSuffix}`).toUpperCase(),
          codigoSA: newExtra1.trim() || filterSA || '6205.20.00',
          nombreProducto: nombreVal,
          marca: newExtra2.trim().toUpperCase() || 'N/A',
          modelo: 'N/A',
          origenCodigo: '214',
          origenNombre: 'REPÚBLICA DOMINICANA',
          unidad: 'Unidades',
          organica: false,
          especificacion: nombreVal,
        };
        persistStore({ ...customStore, producto: [created, ...customStore.producto] });
        break;
      }
      case 'certificado-origen': {
        created = {
          secuencia: `CO-2026-${codeSuffix}`,
          noCertificado: (newCodigo.trim() || `CERT-26-${codeSuffix}`).toUpperCase(),
          codigoSA: filterSA || '6205.20.00',
          tratamiento: nombreVal,
          acuerdoCodigo: '1',
          acuerdoNombre: newExtra1.trim().toUpperCase() || 'DR-CAFTA',
          paisCodigo: '840',
          paisNombre: newExtra2.trim().toUpperCase() || 'ESTADOS UNIDOS',
          fechaEmision: '01/12/2026',
        };
        persistStore({ ...customStore, certificado: [created, ...customStore.certificado] });
        break;
      }
    }

    if (created) {
      onSelect(created);
      onClose();
    }
  };

  const getFieldLabels = (): { nombre: string; codigo: string; extra1?: string; extra2?: string } => {
    switch (kind) {
      case 'exportador':
        return { nombre: 'Nombre / Razón Social *', codigo: 'RNC / Cédula', extra1: 'Dirección', extra2: 'Teléfono' };
      case 'comprador':
        return { nombre: 'Nombre Comprador *', codigo: 'Tax ID / Pasaporte', extra1: 'País (ej. ESTADOS UNIDOS)', extra2: 'Dirección' };
      case 'transportista':
        return { nombre: 'Nombre Naviera / Transportista *', codigo: 'Código (opcional)', extra1: 'RNC', extra2: 'Certificación' };
      case 'producto':
        return { nombre: 'Nombre del Producto *', codigo: 'Código Producto (opc.)', extra1: 'Código S.A. (8 dígitos)', extra2: 'Marca' };
      case 'codigo-sa':
        return { nombre: 'Nombre / Categoría Mercancía *', codigo: 'Código S.A. (ej. 8471.30.00)', extra1: 'Sub-Categoría', extra2: 'Unidad (Unidades/Kg)' };
      case 'certificado-origen':
        return { nombre: 'Tratamiento (ej. DR-CAFTA) *', codigo: 'No. de Certificado', extra1: 'Acuerdo', extra2: 'País Destino' };
      case 'pais-destino':
      case 'pais-transportista':
      case 'pais-origen':
        return { nombre: 'Nombre del País *', codigo: 'Código Numérico', extra1: 'ISO 2 letras (ej. MX)' };
      default:
        return { nombre: 'Nombre *', codigo: 'Código (opcional)', extra1: 'Detalle / Localización' };
    }
  };

  const labels = getFieldLabels();

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lookup-modal-title"
    >
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* SIGA Dialog Header */}
        <div className="bg-[#0B3B60] text-white px-4 py-3 flex items-center justify-between gap-4">
          <h3 id="lookup-modal-title" className="text-sm font-semibold truncate">
            {TITLES[kind]}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de búsqueda"
            className="p-1 rounded hover:bg-white/15 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search toolbar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Escriba código, nombre, RNC o descripción para filtrar..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B3B60]/20 focus:border-[#0B3B60]"
              autoFocus
            />
          </div>
          {kind === 'producto' && filterSA && (
            <span className="text-xs text-slate-600 font-mono">
              Filtrado S.A.: {filterSA}
            </span>
          )}
          <button
            type="button"
            onClick={() => setQuery('')}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-100 text-slate-700"
          >
            Ver Todos
          </button>
          {canAddNew && (
            <button
              type="button"
              onClick={openAddWithQuery}
              className="px-3 py-2 text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white rounded-md inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar Nuevo
            </button>
          )}
        </div>

        {/* Inline Add New Entry Form */}
        {showAddForm && canAddNew && (
          <form onSubmit={handleSaveNewItem} className="p-4 bg-sky-50/70 border-b border-sky-200 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0B3B60]">Agregar Nuevo Registro al Catálogo</span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-500 hover:text-slate-800"
              >
                Cancelar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block font-medium text-slate-700 mb-1">{labels.nombre}</label>
                <input
                  type="text"
                  value={newNombre}
                  onChange={(e) => setNewNombre(e.target.value)}
                  placeholder="Escriba el nombre..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">{labels.codigo}</label>
                <input
                  type="text"
                  value={newCodigo}
                  onChange={(e) => setNewCodigo(e.target.value)}
                  placeholder="Opcional (auto si vacío)"
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
              {labels.extra1 && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">{labels.extra1}</label>
                  <input
                    type="text"
                    value={newExtra1}
                    onChange={(e) => setNewExtra1(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
              )}
              {labels.extra2 && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">{labels.extra2}</label>
                  <input
                    type="text"
                    value={newExtra2}
                    onChange={(e) => setNewExtra2(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#0B3B60] hover:bg-[#092e4b] text-white font-semibold rounded"
              >
                Guardar y Seleccionar
              </button>
            </div>
          </form>
        )}

        {/* Results table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#65A30D] text-white">
              {kind === 'admin' && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Área</th>
                  <th className="px-3 py-2.5 font-semibold">Nombre de Área</th>
                  <th className="px-3 py-2.5 font-semibold">Localización</th>
                  <th className="px-3 py-2.5 font-semibold">Tipo</th>
                </tr>
              )}
              {(kind === 'puerto' || kind === 'deposito') && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Tipo de puerto de uso</th>
                  <th className="px-3 py-2.5 font-semibold">Código</th>
                  <th className="px-3 py-2.5 font-semibold">Nombre de Puerto</th>
                  <th className="px-3 py-2.5 font-semibold">Cód. Int.</th>
                  <th className="px-3 py-2.5 font-semibold">País</th>
                </tr>
              )}
              {(kind === 'pais-destino' || kind === 'pais-transportista' || kind === 'pais-origen') && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Código País</th>
                  <th className="px-3 py-2.5 font-semibold">Nombre del País</th>
                  <th className="px-3 py-2.5 font-semibold">ISO</th>
                </tr>
              )}
              {(kind === 'transportista' || kind === 'exportador' || kind === 'comprador') && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Nombre</th>
                  <th className="px-3 py-2.5 font-semibold">Certificaciones</th>
                  <th className="px-3 py-2.5 font-semibold">Tipo Doc.</th>
                  <th className="px-3 py-2.5 font-semibold">Documento</th>
                </tr>
              )}
              {(kind === 'regimen' || kind === 'acuerdo') && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Código</th>
                  <th className="px-3 py-2.5 font-semibold">Nombre</th>
                  <th className="px-3 py-2.5 font-semibold">Descripción</th>
                </tr>
              )}
              {kind === 'codigo-sa' && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Código de S.A.</th>
                  <th className="px-3 py-2.5 font-semibold">Categoría</th>
                  <th className="px-3 py-2.5 font-semibold">Sub-Categoría</th>
                  <th className="px-3 py-2.5 font-semibold">Unidad</th>
                </tr>
              )}
              {kind === 'producto' && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Código Producto</th>
                  <th className="px-3 py-2.5 font-semibold">Nombre de Producto</th>
                  <th className="px-3 py-2.5 font-semibold">Marca / Modelo</th>
                  <th className="px-3 py-2.5 font-semibold">S.A.</th>
                </tr>
              )}
              {kind === 'certificado-origen' && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">No. de Certificado</th>
                  <th className="px-3 py-2.5 font-semibold">Código S.A.</th>
                  <th className="px-3 py-2.5 font-semibold">Tratamiento</th>
                  <th className="px-3 py-2.5 font-semibold">País</th>
                </tr>
              )}
              {kind === 'formulario-referencia' && (
                <tr>
                  <th className="px-3 py-2.5 font-semibold">No. Formulario de Referencia</th>
                  <th className="px-3 py-2.5 font-semibold">Estado</th>
                  <th className="px-3 py-2.5 font-semibold">Exportador</th>
                  <th className="px-3 py-2.5 font-semibold">Administración</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500 space-y-2">
                    <div>No se encontraron registros que coincidan con "{query}".</div>
                    {canAddNew && (
                      <button
                        type="button"
                        onClick={openAddWithQuery}
                        className="px-3.5 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar "{query || 'nuevo registro'}" ahora
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                rows.map((row: any, idx) => (
                  <tr
                    key={idx}
                    onClick={() => {
                      onSelect(row);
                      onClose();
                    }}
                    className="hover:bg-sky-50 cursor-pointer transition-colors"
                  >
                    {kind === 'admin' && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] tabular-nums">{row.codigo}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nombre}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.localizacion}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.tipo}</td>
                      </>
                    )}
                    {(kind === 'puerto' || kind === 'deposito') && (
                      <>
                        <td className="px-3 py-2.5 text-slate-700">{row.tipoPuertoUso}</td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60]">{row.codigoPuerto}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nombrePuerto}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">{row.codigoInternacional}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.paisNombre}</td>
                      </>
                    )}
                    {(kind === 'pais-destino' || kind === 'pais-transportista' || kind === 'pais-origen') && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] tabular-nums">{row.codigo}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nombre}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">{row.iso2}</td>
                      </>
                    )}
                    {(kind === 'transportista' || kind === 'exportador' || kind === 'comprador') && (
                      <>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nombre}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.certificaciones}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">{row.documentoTipo}</td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] tabular-nums">{row.documentoNumero}</td>
                      </>
                    )}
                    {(kind === 'regimen' || kind === 'acuerdo') && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] tabular-nums">{row.codigo}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nombre}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.descripcion}</td>
                      </>
                    )}
                    {kind === 'codigo-sa' && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] tabular-nums">{row.codigo}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.categoria}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.subCategoria}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.unidadDefault}</td>
                      </>
                    )}
                    {kind === 'producto' && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60]">{row.codigoProducto}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{row.nombreProducto}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.marca} / {row.modelo}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">{row.codigoSA}</td>
                      </>
                    )}
                    {kind === 'certificado-origen' && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60]">{row.noCertificado}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">{row.codigoSA}</td>
                        <td className="px-3 py-2.5 text-slate-800">{row.tratamiento}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.paisNombre}</td>
                      </>
                    )}
                    {kind === 'formulario-referencia' && (
                      <>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] tabular-nums">{row.noDeclaracion}</td>
                        <td className="px-3 py-2.5 text-slate-800">{row.estado}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.exportadorNombre}</td>
                        <td className="px-3 py-2.5 text-slate-600">{row.adminNombre}</td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Seleccione una fila o use "Agregar Nuevo" si el nombre no aparece en la lista.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
