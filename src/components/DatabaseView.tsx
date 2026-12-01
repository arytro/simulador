import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Database,
  Download,
  FileCheck2,
  Globe2,
  Layers,
  MapPin,
  Package,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ACUERDOS_COMERCIALES,
  ADMINISTRACIONES_ADUANA,
  ALMACENES_IMPORTACION,
  CODIGOS_SA_CATALOGO,
  COMPRADORES_CATALOGO,
  EXPORTADORES_CATALOGO,
  PAISES_CATALOGO,
  PRODUCTOS_CATALOGO,
  PROVEEDORES_EXTRANJEROS,
  PUERTOS_CATALOGO,
  REGIMENES_ADUANEROS,
  REGIMENES_IMPORTACION,
  TRANSPORTISTAS_CATALOGO,
} from '../data/catalogs';
import {
  ActiveModule,
  CustomDatabaseStore,
  DeclaracionDUA,
  DeclaracionImportacion,
  SessionUser,
  SolicitudCorreccion,
  StudentReviewInfo,
} from '../types/siga';
import { countCustomDatabaseItems } from '../utils/customDatabase';
import { formatMoney, getTodayDdMmYyyy, validateRncOrCedula } from '../utils/duaXml';

interface DatabaseViewProps {
  sessionUser: SessionUser;
  customDb: CustomDatabaseStore;
  duas: DeclaracionDUA[];
  importaciones: DeclaracionImportacion[];
  correcciones: SolicitudCorreccion[];
  cargaEntradaCount?: number;
  hasActiveExportDraft?: boolean;
  hasActiveImportDraft?: boolean;
  studentReview: StudentReviewInfo | null;
  onUpdateCustomDb: (next: CustomDatabaseStore) => void;
  onExportFullXml: () => void;
  onImportXmlFile: (file: File) => void;
  onClearStudentReview: () => void;
  onNavigateModule: (mod: ActiveModule) => void;
  onOpenDuaInForm?: (dua: DeclaracionDUA) => void;
  onOpenImportInForm?: (imp: DeclaracionImportacion) => void;
}

type DbTab = 'rncs' | 'areas' | 'socios' | 'arancel' | 'expediente';

export const DatabaseView: React.FC<DatabaseViewProps> = ({
  sessionUser,
  customDb,
  duas,
  importaciones,
  correcciones,
  cargaEntradaCount = 0,
  hasActiveExportDraft = false,
  hasActiveImportDraft = false,
  studentReview,
  onUpdateCustomDb,
  onExportFullXml,
  onImportXmlFile,
  onClearStudentReview,
  onNavigateModule,
  onOpenDuaInForm,
  onOpenImportInForm,
}) => {
  const [tab, setTab] = useState<DbTab>('rncs');
  const [search, setSearch] = useState('');
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  // Tab 1: RNC / Empresa form
  const [rncDocTipo, setRncDocTipo] = useState<'RNC' | 'CED'>('RNC');
  const [rncNumero, setRncNumero] = useState('');
  const [rncNombre, setRncNombre] = useState('');
  const [rncArea, setRncArea] = useState('EXPORTADOR / IMPORTADOR');
  const [rncDireccion, setRncDireccion] = useState('');
  const [rncTelefono, setRncTelefono] = useState('');
  const [rncEmail, setRncEmail] = useState('');

  // Tab 2: Áreas / Aduanas / Puertos / Almacenes
  const [areaKind, setAreaKind] = useState<'admin' | 'puerto' | 'almacen'>('admin');
  const [areaCodigo, setAreaCodigo] = useState('');
  const [areaNombre, setAreaNombre] = useState('');
  const [areaDetalle, setAreaDetalle] = useState('');

  // Tab 3: Socios (Compradores / Proveedores / Transportistas)
  const [socioKind, setSocioKind] = useState<'comprador' | 'proveedor' | 'transportista'>('comprador');
  const [socioNombre, setSocioNombre] = useState('');
  const [socioDoc, setSocioDoc] = useState('');
  const [socioPais, setSocioPais] = useState('ESTADOS UNIDOS');
  const [socioEmail, setSocioEmail] = useState('');

  // Tab 4: Arancel, Productos, Regímenes, Acuerdos, Países
  const [arancelKind, setArancelKind] = useState<'producto' | 'sa' | 'regimen' | 'acuerdo' | 'pais'>('producto');
  const [arancelCodigo, setArancelCodigo] = useState('');
  const [arancelNombre, setArancelNombre] = useState('');
  const [arancelExtra, setArancelExtra] = useState('');

  const rncValidation = useMemo(
    () => (rncNumero ? validateRncOrCedula(rncDocTipo, rncNumero) : null),
    [rncDocTipo, rncNumero]
  );

  const totalCustomCount = useMemo(() => countCustomDatabaseItems(customDb), [customDb]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleAddRncEmpresa = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = rncNumero.replace(/[^0-9]/g, '');
    const nombre = rncNombre.trim().toUpperCase();
    if (!nombre || !cleanNum) return;

    const entry = {
      codigo: `EMP-${Date.now().toString().slice(-5)}`,
      tipo: rncArea,
      documentoTipo: rncDocTipo,
      documentoNumero: cleanNum,
      nombre,
      certificaciones: 'Registrado en Base de Datos',
      direccion: rncDireccion.trim().toUpperCase() || 'REPÚBLICA DOMINICANA',
      ciudad: 'SANTO DOMINGO',
      zona: rncArea,
      telefono: rncTelefono.trim() || '809-000-0000',
      fax: '',
      email: rncEmail.trim() || 'contacto@empresa.com.do',
      paisCodigo: '214',
      paisNombre: 'REPÚBLICA DOMINICANA',
    };

    onUpdateCustomDb({
      ...customDb,
      rncsEmpresas: [entry, ...customDb.rncsEmpresas],
    });
    setRncNumero('');
    setRncNombre('');
    setRncDireccion('');
    setRncTelefono('');
    setRncEmail('');
    showToast(`RNC ${cleanNum} (${nombre}) agregado a la Base de Datos en el área ${rncArea}.`);
  };

  const handleAddArea = (e: React.FormEvent) => {
    e.preventDefault();
    const nombre = areaNombre.trim().toUpperCase();
    if (!nombre) return;
    const code = areaCodigo.trim().toUpperCase() || `USR-${Date.now().toString().slice(-4)}`;

    if (areaKind === 'admin') {
      onUpdateCustomDb({
        ...customDb,
        administraciones: [
          {
            codigo: code,
            nombre,
            localizacion: areaDetalle.trim() || 'República Dominicana',
            tipo: 'Marítima',
            puertoDefault: 'DOHAI',
          },
          ...customDb.administraciones,
        ],
      });
    } else if (areaKind === 'puerto') {
      onUpdateCustomDb({
        ...customDb,
        puertos: [
          {
            tipoPuertoUso: (areaDetalle.trim() as 'Terminal Marítimo') || 'Terminal Marítimo',
            codigoPuerto: code,
            nombrePuerto: nombre,
            codigoInternacional: code,
            nombreInternacional: nombre,
            paisCodigo: '214',
            paisNombre: 'REPÚBLICA DOMINICANA',
          },
          ...customDb.puertos,
        ],
      });
    } else {
      onUpdateCustomDb({
        ...customDb,
        almacenes: [
          {
            codigo: code,
            nombre,
            adminCodigo: '10030',
            tipo: areaDetalle.trim() || 'Depósito Fiscal',
          },
          ...customDb.almacenes,
        ],
      });
    }

    setAreaCodigo('');
    setAreaNombre('');
    setAreaDetalle('');
    showToast(`Registro [${code}] ${nombre} guardado en Base de Datos.`);
  };

  const handleAddSocio = (e: React.FormEvent) => {
    e.preventDefault();
    const nombre = socioNombre.trim().toUpperCase();
    if (!nombre) return;
    const doc = socioDoc.trim() || `ID-${Date.now().toString().slice(-5)}`;
    const pais = socioPais.trim().toUpperCase() || 'ESTADOS UNIDOS';

    if (socioKind === 'comprador') {
      onUpdateCustomDb({
        ...customDb,
        compradores: [
          {
            codigo: `CMP-${Date.now().toString().slice(-4)}`,
            tipo: 'Importador Extranjero',
            documentoTipo: 'TID',
            documentoNumero: doc,
            nombre,
            certificaciones: 'Agregado en Base de Datos',
            nacionalidadCodigo: '840',
            nacionalidadNombre: pais,
            direccion: pais,
            email: socioEmail.trim(),
          },
          ...customDb.compradores,
        ],
      });
    } else if (socioKind === 'proveedor') {
      onUpdateCustomDb({
        ...customDb,
        proveedores: [
          {
            codigo: `PRV-${Date.now().toString().slice(-4)}`,
            nombre,
            paisCodigo: '840',
            paisNombre: pais,
            taxId: doc,
            direccion: pais,
            email: socioEmail.trim(),
          },
          ...customDb.proveedores,
        ],
      });
    } else {
      onUpdateCustomDb({
        ...customDb,
        transportistas: [
          {
            codigo: `TR-${Date.now().toString().slice(-4)}`,
            tipo: 'Naviera / Línea Aérea',
            documentoTipo: 'RNC',
            documentoNumero: doc,
            nombre,
            certificaciones: 'Agregada en Base de Datos',
            nacionalidadCodigo: '214',
            nacionalidadNombre: pais,
            medioDefault: '[HR32-1] MARÍTIMAS',
          },
          ...customDb.transportistas,
        ],
      });
    }

    setSocioNombre('');
    setSocioDoc('');
    setSocioEmail('');
    showToast(`${nombre} agregado correctamente a Socios Comerciales.`);
  };

  const handleAddArancel = (e: React.FormEvent) => {
    e.preventDefault();
    const nombre = arancelNombre.trim().toUpperCase();
    if (!nombre) return;
    const code = arancelCodigo.trim().toUpperCase() || `COD-${Date.now().toString().slice(-4)}`;

    if (arancelKind === 'producto') {
      onUpdateCustomDb({
        ...customDb,
        productos: [
          {
            codigoProducto: `PRT-${Date.now().toString().slice(-5)}`,
            codigoSA: arancelCodigo.trim() || '6205.20.00',
            nombreProducto: nombre,
            marca: arancelExtra.trim().toUpperCase() || 'GENÉRICA',
            modelo: 'ESTÁNDAR',
            origenCodigo: '214',
            origenNombre: 'REPÚBLICA DOMINICANA',
            unidad: 'Unidades',
            organica: false,
            especificacion: nombre,
          },
          ...customDb.productos,
        ],
      });
    } else if (arancelKind === 'sa') {
      onUpdateCustomDb({
        ...customDb,
        codigosSa: [
          {
            codigo: code,
            categoria: nombre,
            subCategoria: arancelExtra.trim() || 'Agregado manualmente',
            unidadDefault: 'Unidades',
          },
          ...customDb.codigosSa,
        ],
      });
    } else if (arancelKind === 'regimen') {
      onUpdateCustomDb({
        ...customDb,
        regimenes: [
          { codigo: code, nombre, descripcion: arancelExtra.trim() || 'Régimen agregado por usuario' },
          ...customDb.regimenes,
        ],
      });
    } else if (arancelKind === 'acuerdo') {
      onUpdateCustomDb({
        ...customDb,
        acuerdos: [
          { codigo: code, nombre, descripcion: arancelExtra.trim() || 'Acuerdo agregado por usuario' },
          ...customDb.acuerdos,
        ],
      });
    } else {
      onUpdateCustomDb({
        ...customDb,
        paises: [
          { codigo: code, nombre, iso2: (arancelExtra.trim() || nombre.slice(0, 2)).toUpperCase() },
          ...customDb.paises,
        ],
      });
    }

    setArancelCodigo('');
    setArancelNombre('');
    setArancelExtra('');
    showToast(`Registro ${nombre} guardado en Base de Datos.`);
  };

  const q = search.trim().toLowerCase();

  const mergedRncs = useMemo(() => {
    const customRows = customDb.rncsEmpresas.map((r) => ({ ...r, isCustom: true }));
    const baseRows = onlyCustom
      ? []
      : EXPORTADORES_CATALOGO.map((r) => ({ ...r, isCustom: false }));
    return [...customRows, ...baseRows].filter(
      (r) =>
        !q ||
        r.nombre.toLowerCase().includes(q) ||
        r.documentoNumero.toLowerCase().includes(q) ||
        r.tipo.toLowerCase().includes(q) ||
        r.direccion.toLowerCase().includes(q)
    );
  }, [customDb.rncsEmpresas, onlyCustom, q]);

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono font-semibold text-[#0B3B60] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            <span>Base de Datos Local SIGA / DGII · Respaldo Portátil XML</span>
          </div>
          <h1 className="text-base font-bold text-slate-900 mt-0.5">
            Base de Datos Maestra (RNCs, Áreas, Catálogos y Entrega XML para Revisión)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importFileRef}
            type="file"
            accept=".xml,text/xml"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportXmlFile(file);
                setTab('expediente');
                showToast(`Archivo "${file.name}" importado. Revise el expediente o abra el formulario para ver todos los cambios.`);
              }
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar XML (Modo Maestro)
          </button>
          <button
            type="button"
            onClick={() => {
              onExportFullXml();
              showToast('Archivo XML Completo guardado y descargado con sus cambios en Declaración Exportación, Importación y Base de Datos.');
            }}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B3B60] hover:bg-[#092e4b] rounded flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Guardar y Exportar XML Completo
          </button>
        </div>
      </div>

      {/* Teacher Review Mode Banner */}
      {studentReview && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-4 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-bold text-sm flex items-center gap-2 text-emerald-900">
              <UserCheck className="w-4 h-4" />
              Modo Revisión de Maestro — Expediente del Alumno Importado
            </div>
            <div>
              Alumno: <strong>{studentReview.nombreAlumno}</strong> · Cédula:{' '}
              <span className="font-mono">{studentReview.cedulaAlumno}</span> · Perfil:{' '}
              <strong>{studentReview.perfilAlumno}</strong> · Empresa:{' '}
              <strong>{studentReview.empresaAlumno}</strong> (RNC:{' '}
              <span className="font-mono">{studentReview.rncAlumno}</span>)
            </div>
            <div className="text-emerald-800">
              Cargado desde <span className="font-mono">{studentReview.archivoOrigen || 'archivo.xml'}</span>:{' '}
              <strong>{studentReview.totalRncsAgregados}</strong> registro(s) agregados a BD,{' '}
              <strong>{studentReview.totalDuasExportacion}</strong> DUA(s) Exportación,{' '}
              <strong>{studentReview.totalImportaciones}</strong> Importación(es),{' '}
              <strong>{studentReview.totalCorrecciones}</strong> Corrección(es).
            </div>
            {duas[0] && (
              <div className="text-emerald-900 font-medium pt-0.5">
                Última DUA Exportación cargada: No. Decl.{' '}
                <span className="font-mono font-bold">{duas[0].noDeclaracion || '(Sin número)'}</span> · Doc. Embarque:{' '}
                <span className="font-mono font-bold">{duas[0].docEmbarque || '—'}</span> · Exportador:{' '}
                <strong>{duas[0].exportadorNombre || '—'}</strong>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateModule('dua-register')}
              className="px-3 py-1.5 bg-[#0B3B60] hover:bg-[#092e4b] text-white rounded font-semibold"
            >
              Ver Formulario Exportación
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('import-register')}
              className="px-3 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white rounded font-semibold"
            >
              Ver Formulario Importación
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('dua-search')}
              className="px-2.5 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-100 rounded font-medium text-emerald-900"
            >
              Listado Exportaciones
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('import-search')}
              className="px-2.5 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-100 rounded font-medium text-emerald-900"
            >
              Listado Importaciones
            </button>
            <button
              type="button"
              onClick={onClearStudentReview}
              className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded"
              title="Ocultar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="bg-sky-50 border border-sky-200 rounded-lg px-4 py-2.5 text-xs text-sky-900 font-medium flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-[#0B3B60] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Navigation Tabs + Filter */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setTab('rncs')}
            className={`px-3 py-1.5 font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              tab === 'rncs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            RNC y Empresas ({customDb.rncsEmpresas.length + EXPORTADORES_CATALOGO.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('areas')}
            className={`px-3 py-1.5 font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              tab === 'areas' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Áreas, Aduanas y Almacenes
          </button>
          <button
            type="button"
            onClick={() => setTab('socios')}
            className={`px-3 py-1.5 font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              tab === 'socios' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            Compradores / Proveedores / Navieras
          </button>
          <button
            type="button"
            onClick={() => setTab('arancel')}
            className={`px-3 py-1.5 font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              tab === 'arancel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Productos, S.A. y Regímenes
          </button>
          <button
            type="button"
            onClick={() => setTab('expediente')}
            className={`px-3 py-1.5 font-medium rounded-md transition-colors flex items-center gap-1.5 ${
              tab === 'expediente' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Contenido del XML ({totalCustomCount} agregados)
          </button>
        </div>

        {tab !== 'expediente' && (
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyCustom}
                onChange={(e) => setOnlyCustom(e.target.checked)}
              />
              Solo agregados ({totalCustomCount})
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en base de datos..."
                className="pl-8 pr-3 py-1.5 border border-slate-300 rounded bg-white w-52"
              />
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: RNCs y Empresas */}
      {tab === 'rncs' && (
        <div className="space-y-4">
          <form onSubmit={handleAddRncEmpresa} className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 font-bold text-[#0B3B60] uppercase">
              Agregar Nuevo RNC / Empresa a la Base de Datos (Cualquier combinación de 9 dígitos funciona)
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-6 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">* Tipo / RNC (9 dígitos)</label>
                <div className="flex gap-1">
                  <select
                    value={rncDocTipo}
                    onChange={(e) => setRncDocTipo(e.target.value as 'RNC' | 'CED')}
                    className="w-16 px-1.5 py-1.5 border border-slate-300 rounded bg-white font-mono"
                  >
                    <option value="RNC">RNC</option>
                    <option value="CED">CED</option>
                  </select>
                  <input
                    type="text"
                    value={rncNumero}
                    onChange={(e) => setRncNumero(e.target.value)}
                    placeholder="Ej. 123456789"
                    required
                    className="flex-1 min-w-0 px-2 py-1.5 font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                {rncValidation && (
                  <p className={`text-[11px] mt-1 ${rncValidation.valid ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {rncValidation.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">* Nombre o Razón Social</label>
                <input
                  type="text"
                  value={rncNombre}
                  onChange={(e) => setRncNombre(e.target.value)}
                  placeholder="Ej. IMPORTADORA CARIBE S.R.L."
                  required
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">* Área / Clasificación</label>
                <select
                  value={rncArea}
                  onChange={(e) => setRncArea(e.target.value)}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="EXPORTADOR / IMPORTADOR">Exportador / Importador</option>
                  <option value="EXPORTADOR">Exportador</option>
                  <option value="IMPORTADOR">Importador</option>
                  <option value="ZONA FRANCA">Zona Franca</option>
                  <option value="AGENTE / CONSOLIDADOR">Agente / Consolidador</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Dirección / Ciudad</label>
                <input
                  type="text"
                  value={rncDireccion}
                  onChange={(e) => setRncDireccion(e.target.value)}
                  placeholder="Santo Domingo..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>

              <div className="flex flex-col justify-between">
                <label className="block font-medium text-slate-700 mb-1">Teléfono / E-mail</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={rncTelefono}
                    onChange={(e) => setRncTelefono(e.target.value)}
                    placeholder="809-..."
                    className="w-1/2 px-2 py-1.5 border border-slate-300 rounded bg-white"
                  />
                  <button
                    type="submit"
                    className="w-1/2 px-2.5 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white font-semibold rounded flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#65A30D] text-white">
                  <tr>
                    <th className="px-3 py-2">RNC / Cédula</th>
                    <th className="px-3 py-2">Nombre / Razón Social</th>
                    <th className="px-3 py-2">Área / Tipo</th>
                    <th className="px-3 py-2">Dirección</th>
                    <th className="px-3 py-2">Origen</th>
                    <th className="px-3 py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {mergedRncs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        No hay registros que coincidan con el filtro.
                      </td>
                    </tr>
                  ) : (
                    mergedRncs.map((r, i) => (
                      <tr key={`${r.documentoNumero}-${r.nombre}-${i}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-semibold text-[#0B3B60]">
                          {r.documentoTipo}: {r.documentoNumero}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.nombre}</td>
                        <td className="px-3 py-2 text-slate-700">{r.tipo}</td>
                        <td className="px-3 py-2 text-slate-600">{r.direccion}</td>
                        <td className="px-3 py-2 font-semibold">
                          {r.isCustom ? (
                            <span className="text-emerald-700">Agregado (Editable)</span>
                          ) : (
                            <span className="text-slate-500">Base SIGA</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {r.isCustom ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  rncsEmpresas: customDb.rncsEmpresas.filter(
                                    (x) => !(x.documentoNumero === r.documentoNumero && x.nombre === r.nombre)
                                  ),
                                })
                              }
                              className="text-red-600 hover:underline inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Borrar
                            </button>
                          ) : (
                            <span className="text-slate-400">Oficial</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Áreas, Aduanas, Puertos y Almacenes */}
      {tab === 'areas' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'admin', label: 'Administraciones / Áreas Aduaneras' },
                { id: 'puerto', label: 'Puertos / Depósitos de Salida y Llegada' },
                { id: 'almacen', label: 'Almacenes Fiscales (Importación)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAreaKind(opt.id as typeof areaKind)}
                  className={`px-3 py-1.5 rounded font-medium border ${
                    areaKind === opt.id
                      ? 'bg-[#0B3B60] text-white border-[#0B3B60]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddArea} className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Código (opcional)</label>
                <input
                  type="text"
                  value={areaCodigo}
                  onChange={(e) => setAreaCodigo(e.target.value)}
                  placeholder={areaKind === 'admin' ? 'Ej. 10099' : 'Ej. DOUSR'}
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">* Nombre del Área / Aduana / Almacén</label>
                <input
                  type="text"
                  value={areaNombre}
                  onChange={(e) => setAreaNombre(e.target.value)}
                  required
                  placeholder="Escriba el nombre..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-medium text-slate-700 mb-1">Ubicación / Tipo</label>
                  <input
                    type="text"
                    value={areaDetalle}
                    onChange={(e) => setAreaDetalle(e.target.value)}
                    placeholder="Rep. Dom."
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white font-semibold rounded flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#65A30D] text-white">
                <tr>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">Ubicación / Tipo</th>
                  <th className="px-3 py-2">Origen</th>
                  <th className="px-3 py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {areaKind === 'admin' &&
                  [
                    ...customDb.administraciones.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : ADMINISTRACIONES_ADUANA.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.codigo.toLowerCase().includes(q))
                    .map((a, idx) => (
                      <tr key={`${a.codigo}-${a.nombre}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-semibold text-[#0B3B60]">{a.codigo}</td>
                        <td className="px-3 py-2 font-medium">{a.nombre}</td>
                        <td className="px-3 py-2 text-slate-600">{a.localizacion}</td>
                        <td className="px-3 py-2">{a.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                        <td className="px-3 py-2 text-right">
                          {a.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  administraciones: customDb.administraciones.filter((x) => x.codigo !== a.codigo || x.nombre !== a.nombre),
                                })
                              }
                              className="text-red-600 hover:underline"
                            >
                              Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}

                {areaKind === 'puerto' &&
                  [
                    ...customDb.puertos.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : PUERTOS_CATALOGO.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombrePuerto.toLowerCase().includes(q) || x.codigoPuerto.toLowerCase().includes(q))
                    .map((p, idx) => (
                      <tr key={`${p.codigoPuerto}-${p.nombrePuerto}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-semibold text-[#0B3B60]">{p.codigoPuerto}</td>
                        <td className="px-3 py-2 font-medium">{p.nombrePuerto}</td>
                        <td className="px-3 py-2 text-slate-600">{p.tipoPuertoUso}</td>
                        <td className="px-3 py-2">{p.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                        <td className="px-3 py-2 text-right">
                          {p.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  puertos: customDb.puertos.filter((x) => x.codigoPuerto !== p.codigoPuerto || x.nombrePuerto !== p.nombrePuerto),
                                })
                              }
                              className="text-red-600 hover:underline"
                            >
                              Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}

                {areaKind === 'almacen' &&
                  [
                    ...customDb.almacenes.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : ALMACENES_IMPORTACION.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.codigo.toLowerCase().includes(q))
                    .map((al, idx) => (
                      <tr key={`${al.codigo}-${al.nombre}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-semibold text-[#0B3B60]">{al.codigo}</td>
                        <td className="px-3 py-2 font-medium">{al.nombre}</td>
                        <td className="px-3 py-2 text-slate-600">{al.tipo}</td>
                        <td className="px-3 py-2">{al.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                        <td className="px-3 py-2 text-right">
                          {al.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  almacenes: customDb.almacenes.filter((x) => x.codigo !== al.codigo || x.nombre !== al.nombre),
                                })
                              }
                              className="text-red-600 hover:underline"
                            >
                              Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Socios (Compradores, Proveedores, Transportistas) */}
      {tab === 'socios' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'comprador', label: 'Compradores Extranjeros' },
                { id: 'proveedor', label: 'Proveedores Extranjeros (Importación)' },
                { id: 'transportista', label: 'Navieras / Transportistas (RNC/TID)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSocioKind(opt.id as typeof socioKind)}
                  className={`px-3 py-1.5 rounded font-medium border ${
                    socioKind === opt.id
                      ? 'bg-[#0B3B60] text-white border-[#0B3B60]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddSocio} className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">* Nombre</label>
                <input
                  type="text"
                  value={socioNombre}
                  onChange={(e) => setSocioNombre(e.target.value)}
                  required
                  placeholder="Nombre de la empresa o socio..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">RNC / Tax ID / Pasaporte</label>
                <input
                  type="text"
                  value={socioDoc}
                  onChange={(e) => setSocioDoc(e.target.value)}
                  placeholder="Ej. 123456789 o US-EIN..."
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-medium text-slate-700 mb-1">País</label>
                  <input
                    type="text"
                    value={socioPais}
                    onChange={(e) => setSocioPais(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white font-semibold rounded flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#65A30D] text-white">
                <tr>
                  <th className="px-3 py-2">Documento / Tax ID</th>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">País</th>
                  <th className="px-3 py-2">Origen</th>
                  <th className="px-3 py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {socioKind === 'comprador' &&
                  [
                    ...customDb.compradores.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : COMPRADORES_CATALOGO.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.documentoNumero.toLowerCase().includes(q))
                    .map((c, idx) => (
                      <tr key={`${c.documentoNumero}-${c.nombre}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{c.documentoNumero}</td>
                        <td className="px-3 py-2 font-medium">{c.nombre}</td>
                        <td className="px-3 py-2">{c.nacionalidadNombre}</td>
                        <td className="px-3 py-2">{c.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                        <td className="px-3 py-2 text-right">
                          {c.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  compradores: customDb.compradores.filter((x) => x.nombre !== c.nombre || x.documentoNumero !== c.documentoNumero),
                                })
                              }
                              className="text-red-600 hover:underline"
                            >
                              Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}

                {socioKind === 'proveedor' &&
                  [
                    ...customDb.proveedores.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : PROVEEDORES_EXTRANJEROS.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.taxId.toLowerCase().includes(q))
                    .map((p, idx) => (
                      <tr key={`${p.codigo}-${p.nombre}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{p.taxId}</td>
                        <td className="px-3 py-2 font-medium">{p.nombre}</td>
                        <td className="px-3 py-2">{p.paisNombre}</td>
                        <td className="px-3 py-2">{p.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                        <td className="px-3 py-2 text-right">
                          {p.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  proveedores: customDb.proveedores.filter((x) => x.nombre !== p.nombre || x.codigo !== p.codigo),
                                })
                              }
                              className="text-red-600 hover:underline"
                            >
                              Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}

                {socioKind === 'transportista' &&
                  [
                    ...customDb.transportistas.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : TRANSPORTISTAS_CATALOGO.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.documentoNumero.toLowerCase().includes(q))
                    .map((t, idx) => (
                      <tr key={`${t.codigo}-${t.nombre}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{t.documentoNumero}</td>
                        <td className="px-3 py-2 font-medium">{t.nombre}</td>
                        <td className="px-3 py-2">{t.nacionalidadNombre}</td>
                        <td className="px-3 py-2">{t.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                        <td className="px-3 py-2 text-right">
                          {t.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDb({
                                  ...customDb,
                                  transportistas: customDb.transportistas.filter((x) => x.nombre !== t.nombre || x.codigo !== t.codigo),
                                })
                              }
                              className="text-red-600 hover:underline"
                            >
                              Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Arancel, Productos, Regímenes, Acuerdos, Países */}
      {tab === 'arancel' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'producto', label: 'Productos' },
                { id: 'sa', label: 'Códigos S.A.' },
                { id: 'regimen', label: 'Regímenes' },
                { id: 'acuerdo', label: 'Acuerdos' },
                { id: 'pais', label: 'Países' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setArancelKind(opt.id as typeof arancelKind)}
                  className={`px-3 py-1.5 rounded font-medium border ${
                    arancelKind === opt.id
                      ? 'bg-[#0B3B60] text-white border-[#0B3B60]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddArancel} className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {arancelKind === 'producto' ? 'Código S.A.' : 'Código'}
                </label>
                <input
                  type="text"
                  value={arancelCodigo}
                  onChange={(e) => setArancelCodigo(e.target.value)}
                  placeholder={arancelKind === 'producto' || arancelKind === 'sa' ? 'Ej. 8471.30.00' : 'Código'}
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">* Nombre / Descripción</label>
                <input
                  type="text"
                  value={arancelNombre}
                  onChange={(e) => setArancelNombre(e.target.value)}
                  required
                  placeholder="Escriba el nombre..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-medium text-slate-700 mb-1">Detalle / ISO / Marca</label>
                  <input
                    type="text"
                    value={arancelExtra}
                    onChange={(e) => setArancelExtra(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white font-semibold rounded flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#65A30D] text-white">
                <tr>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Nombre / Descripción</th>
                  <th className="px-3 py-2">Detalle</th>
                  <th className="px-3 py-2">Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {arancelKind === 'producto' &&
                  [
                    ...customDb.productos.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : PRODUCTOS_CATALOGO.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombreProducto.toLowerCase().includes(q) || x.codigoSA.includes(q))
                    .map((p, i) => (
                      <tr key={`${p.codigoProducto}-${i}`}>
                        <td className="px-3 py-2 font-mono">{p.codigoSA}</td>
                        <td className="px-3 py-2 font-medium">{p.nombreProducto}</td>
                        <td className="px-3 py-2 text-slate-600">{p.marca}</td>
                        <td className="px-3 py-2">{p.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                      </tr>
                    ))}
                {arancelKind === 'sa' &&
                  [
                    ...customDb.codigosSa.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : CODIGOS_SA_CATALOGO.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.codigo.includes(q) || x.categoria.toLowerCase().includes(q))
                    .map((s, i) => (
                      <tr key={`${s.codigo}-${i}`}>
                        <td className="px-3 py-2 font-mono font-semibold text-[#0B3B60]">{s.codigo}</td>
                        <td className="px-3 py-2 font-medium">{s.categoria}</td>
                        <td className="px-3 py-2 text-slate-600">{s.subCategoria}</td>
                        <td className="px-3 py-2">{s.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                      </tr>
                    ))}
                {arancelKind === 'regimen' &&
                  [
                    ...customDb.regimenes.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : [...REGIMENES_ADUANEROS, ...REGIMENES_IMPORTACION].map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.codigo.includes(q))
                    .map((r, i) => (
                      <tr key={`${r.codigo}-${r.nombre}-${i}`}>
                        <td className="px-3 py-2 font-mono">{r.codigo}</td>
                        <td className="px-3 py-2 font-medium">{r.nombre}</td>
                        <td className="px-3 py-2 text-slate-600">{r.descripcion}</td>
                        <td className="px-3 py-2">{r.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                      </tr>
                    ))}
                {arancelKind === 'acuerdo' &&
                  [
                    ...customDb.acuerdos.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : ACUERDOS_COMERCIALES.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.codigo.includes(q))
                    .map((a, i) => (
                      <tr key={`${a.codigo}-${i}`}>
                        <td className="px-3 py-2 font-mono">{a.codigo}</td>
                        <td className="px-3 py-2 font-medium">{a.nombre}</td>
                        <td className="px-3 py-2 text-slate-600">{a.descripcion}</td>
                        <td className="px-3 py-2">{a.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                      </tr>
                    ))}
                {arancelKind === 'pais' &&
                  [
                    ...customDb.paises.map((x) => ({ ...x, isCustom: true })),
                    ...(onlyCustom ? [] : PAISES_CATALOGO.map((x) => ({ ...x, isCustom: false }))),
                  ]
                    .filter((x) => !q || x.nombre.toLowerCase().includes(q) || x.codigo.includes(q))
                    .map((pa, i) => (
                      <tr key={`${pa.codigo}-${i}`}>
                        <td className="px-3 py-2 font-mono">{pa.codigo}</td>
                        <td className="px-3 py-2 font-medium">{pa.nombre}</td>
                        <td className="px-3 py-2 font-mono">{pa.iso2}</td>
                        <td className="px-3 py-2">{pa.isCustom ? <span className="text-emerald-700 font-semibold">Agregado</span> : 'Base SIGA'}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Expediente Completo para Entrega / Revisión del Maestro */}
      {tab === 'expediente' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <h2 className="font-bold text-[#0B3B60] uppercase">
              Paquete Completo de Entrega XML (Alumno ↔ Maestro)
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Al pulsar <strong>Guardar y Exportar XML Completo</strong>, se genera un único archivo <code>.xml</code> que incluye al usuario activo (<strong>{sessionUser.nombre}</strong> — RNC <span className="font-mono">{sessionUser.rncEmpresa}</span>), todos los RNCs y áreas agregadas a esta Base de Datos ({totalCustomCount}), todas sus declaraciones de Exportación ({duas.length}), Importación ({importaciones.length}), Correcciones ({correcciones.length}) y Entradas de Carga ({cargaEntradaCount}), además de cualquier cambio en curso en los formularios. Cuando el maestro importe ese mismo XML en su sesión, verá toda esta información al instante.
            </p>
            {(hasActiveExportDraft || hasActiveImportDraft) && (
              <div className="bg-sky-50 border border-sky-200 rounded p-2.5 text-sky-900">
                <strong>Borrador activo detectado:</strong>{' '}
                {hasActiveExportDraft && 'Cambios en Declaración de Exportación listos para incluirse automáticamente. '}
                {hasActiveImportDraft && 'Cambios en Declaración de Importación listos para incluirse automáticamente.'}
              </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="text-slate-500">Registros Agregados en BD</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#0B3B60] mt-0.5">{totalCustomCount}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="text-slate-500">DUAs Exportación</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#0B3B60] mt-0.5">{duas.length}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="text-slate-500">Declaraciones Importación</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#0B3B60] mt-0.5">{importaciones.length}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="text-slate-500">Fecha de Corte</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#0B3B60] mt-0.5">{getTodayDdMmYyyy()}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 font-bold text-[#0B3B60] uppercase">
                DUAs de Exportación Incluidas ({duas.length})
              </div>
              <div className="divide-y divide-slate-200">
                {duas.map((d) => (
                  <div key={d.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono font-semibold text-[#0B3B60]">
                        {d.noDeclaracion || '(Sin número asignado)'}
                        {d.docEmbarque ? <span className="ml-2 text-slate-600 font-normal">· B/L: {d.docEmbarque}</span> : null}
                      </div>
                      <div className="text-slate-600">{d.exportadorNombre || 'Sin exportador'} (RNC: {d.exportadorDocNumero || '—'})</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-semibold">US$ {formatMoney(d.valorFobTotal)}</div>
                        <div className="text-[11px] text-slate-500">{d.estado}</div>
                      </div>
                      {onOpenDuaInForm && (
                        <button
                          type="button"
                          onClick={() => onOpenDuaInForm(d)}
                          className="px-2 py-1 text-[11px] font-medium text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded"
                        >
                          Abrir
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 font-bold text-[#0B3B60] uppercase">
                Declaraciones de Importación Incluidas ({importaciones.length})
              </div>
              <div className="divide-y divide-slate-200">
                {importaciones.map((imp) => (
                  <div key={imp.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono font-semibold text-[#0B3B60]">
                        {imp.noDeclaracion || '(Sin número asignado)'}
                        {imp.docEmbarque ? <span className="ml-2 text-slate-600 font-normal">· B/L: {imp.docEmbarque}</span> : null}
                      </div>
                      <div className="text-slate-600">{imp.importadorNombre || 'Sin importador'} (RNC: {imp.importadorDocNumero || '—'})</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-semibold">RD$ {formatMoney(imp.totalLiquidacionRd)}</div>
                        <div className="text-[11px] text-slate-500">{imp.estado}</div>
                      </div>
                      {onOpenImportInForm && (
                        <button
                          type="button"
                          onClick={() => onOpenImportInForm(imp)}
                          className="px-2 py-1 text-[11px] font-medium text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded"
                        >
                          Abrir
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
