import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Save,
  Send,
  List,
  CreditCard,
  CheckCircle2,
  XCircle,
  Trash2,
  Eye,
  ArrowLeft,
  Calculator,
  AlertTriangle,
  Download,
  Upload,
  Eraser,
} from 'lucide-react';
import {
  CustomDatabaseStore,
  DeclaracionImportacion,
  DuaStatus,
  ImportacionItem,
  SessionUser,
} from '../types/siga';
import {
  ACUERDOS_COMERCIALES,
  ADMINISTRACIONES_ADUANA,
  ALMACENES_IMPORTACION,
  EXPORTADORES_CATALOGO,
  INITIAL_DUAS,
  PAISES_CATALOGO,
  PROVEEDORES_EXTRANJEROS,
  PUERTOS_CATALOGO,
  REGIMENES_IMPORTACION,
} from '../data/catalogs';
import {
  extractCustomEntitiesFromImportacion,
  formatMoney,
  generateImportacionXml,
  generateImportDeclarationNumber,
  getTodayDdMmYyyy,
  parseAnySigaXml,
  ParsedSigaPackage,
  recalculateImportTotals,
  validateRncOrCedula,
} from '../utils/duaXml';
import { countCustomDatabaseItems, loadCustomDatabase, mergeCustomDatabases, saveCustomDatabase } from '../utils/customDatabase';

type NewImpCatalogField =
  | 'admin'
  | 'regimen'
  | 'almacen'
  | 'puerto'
  | 'acuerdo'
  | 'proveedor'
  | 'pais-prov'
  | null;

interface ImportacionViewProps {
  mode: 'register' | 'search';
  sessionUser: SessionUser;
  importaciones: DeclaracionImportacion[];
  initialDraft?: DeclaracionImportacion | null;
  customDb?: CustomDatabaseStore;
  onUpdateCustomDb?: (next: CustomDatabaseStore) => void;
  onDraftChange?: (draft: DeclaracionImportacion) => void;
  onResetNewDraft?: () => void;
  onImportFullPackage?: (pkg: ParsedSigaPackage, fileName: string) => void;
  onExportFullFromImport?: (currentImp: DeclaracionImportacion) => DeclaracionImportacion;
  onSwitchMode: (mode: 'register' | 'search') => void;
  onSaveTemporal: (imp: DeclaracionImportacion) => DeclaracionImportacion;
  onPresentImport: (imp: DeclaracionImportacion) => DeclaracionImportacion;
  onDeleteTemporal: (id: string) => void;
  onPayLiquidation: (id: string, metodo: string) => void;
  onSimulateOfficerAction: (id: string, status: DuaStatus) => void;
}

export function createEmptyImportacion(user: SessionUser): DeclaracionImportacion {
  const isImportador = user.perfil === 'IMPORTADOR';
  const isAgente = user.perfil === 'AGENTE DE ADUANAS';

  return recalculateImportTotals({
    id: `imp-${Date.now()}`,
    fechaDeclaracion: getTodayDdMmYyyy(),
    noDeclaracion: '',
    adminCodigo: '10030',
    adminNombre: 'ADMINISTRACION HAINA ORIENTAL',
    regimenCodigo: '01',
    regimenNombre: 'IMPORTACION A CONSUMO',
    acuerdoCodigo: '0',
    acuerdoNombre: 'SIN ACUERDO',
    importadorNombre: isImportador ? user.nombreEmpresa : '',
    importadorDocTipo: 'RNC',
    importadorDocNumero: isImportador ? user.rncEmpresa : '',
    importadorDireccion: isImportador ? user.direccionEmpresa : '',
    importadorEmail: isImportador ? user.emailEmpresa : '',
    agenteNombre: isAgente ? `${user.licenciaAgente || 'CED0950'} - ${user.nombre}` : '',
    agenteLicencia: isAgente ? user.licenciaAgente || 'CED0950' : '',
    proveedorNombre: 'GLOBAL INDUSTRIAL SUPPLY CORP.',
    proveedorPaisCodigo: '840',
    proveedorPaisNombre: 'ESTADOS UNIDOS',
    proveedorTaxId: 'US-EIN-593820114',
    docEmbarque: '',
    noManifiesto: '',
    puertoEmbarque: 'USMIA · MIAMI, FL',
    puertoLlegadaCodigo: 'DOHAI',
    puertoLlegadaNombre: 'RIO HAINA',
    almacenCodigo: 'ALM-HAI-01',
    almacenNombre: 'DEPOSITO FISCAL HAINA ORIENTAL (HIT)',
    medioTransporte: '[HR32-1] MARÍTIMAS',
    noContenedor: '',
    noChasis: '',
    items: [],
    tasaCambio: 60.2,
    fobTotalUsd: 0,
    fleteUsd: 1200,
    seguroUsd: 150,
    otrosGastosUsd: 0,
    cifTotalUsd: 0,
    cifTotalRd: 0,
    arancelRd: 0,
    iscRd: 0,
    baseItbisRd: 0,
    itbisAduanasRd: 0,
    tasaServicioRd: 1500,
    totalLiquidacionRd: 0,
    ncfImportacion606: 'B0100000000',
    observacion: '',
    estado: 'Temporal',
    selectividad: 'Pendiente',
    liquidacionPagada: false,
  });
}

const emptyItemDraft = (): Omit<ImportacionItem, 'id' | 'sec'> => ({
  codigoSA: '8471.30.00',
  descripcion: 'EQUIPOS DE PROCESAMIENTO DE DATOS / MAQUINARIA',
  paisOrigenCodigo: '840',
  paisOrigenNombre: 'ESTADOS UNIDOS',
  unidad: 'Unidades',
  cantidad: 10,
  fobTotalUsd: 8500,
  pesoKg: 120,
  tasaArancelPct: 14,
  tasaIscPct: 0,
  aplicaPreferencia: false,
});

export const ImportacionView: React.FC<ImportacionViewProps> = ({
  mode,
  sessionUser,
  importaciones,
  initialDraft,
  customDb,
  onUpdateCustomDb,
  onDraftChange,
  onResetNewDraft,
  onImportFullPackage,
  onExportFullFromImport,
  onSwitchMode,
  onSaveTemporal,
  onPresentImport,
  onDeleteTemporal,
  onPayLiquidation,
  onSimulateOfficerAction,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formImp, setFormImp] = useState<DeclaracionImportacion>(() =>
    recalculateImportTotals(initialDraft || createEmptyImportacion(sessionUser))
  );

  useEffect(() => {
    onDraftChange?.(formImp);
  }, [formImp, onDraftChange]);

  const xmlFileRef = useRef<HTMLInputElement>(null);
  const [itemDraft, setItemDraft] = useState(emptyItemDraft);
  const [errors, setErrors] = useState<string[]>([]);
  const [infoDialog, setInfoDialog] = useState<{ title: string; body: string } | null>(null);
  const [localDb, setLocalDb] = useState<CustomDatabaseStore>(() => loadCustomDatabase());
  const activeDb = customDb ?? localDb;
  const [addingField, setAddingField] = useState<NewImpCatalogField>(null);
  const [newEntryName, setNewEntryName] = useState('');
  const [newEntryCode, setNewEntryCode] = useState('');
  const [newEntryExtra, setNewEntryExtra] = useState('');

  const allAdmins = useMemo(() => [...activeDb.administraciones, ...ADMINISTRACIONES_ADUANA], [activeDb.administraciones]);
  const allRegimenes = useMemo(() => [...activeDb.regimenes, ...REGIMENES_IMPORTACION], [activeDb.regimenes]);
  const allAlmacenes = useMemo(() => [...activeDb.almacenes, ...ALMACENES_IMPORTACION], [activeDb.almacenes]);
  const allPuertos = useMemo(() => [...activeDb.puertos, ...PUERTOS_CATALOGO], [activeDb.puertos]);
  const allAcuerdos = useMemo(() => [...activeDb.acuerdos, ...ACUERDOS_COMERCIALES], [activeDb.acuerdos]);
  const allProveedores = useMemo(() => [...activeDb.proveedores, ...PROVEEDORES_EXTRANJEROS], [activeDb.proveedores]);
  const allPaises = useMemo(() => [...activeDb.paises, ...PAISES_CATALOGO], [activeDb.paises]);
  const allEmpresasRnc = useMemo(() => [...activeDb.rncsEmpresas, ...EXPORTADORES_CATALOGO], [activeDb.rncsEmpresas]);

  const persistDb = (next: CustomDatabaseStore) => {
    if (onUpdateCustomDb) {
      onUpdateCustomDb(next);
    } else {
      setLocalDb(next);
      saveCustomDatabase(next);
    }
  };

  const openAddField = (field: NewImpCatalogField) => {
    setAddingField(field);
    setNewEntryName('');
    setNewEntryCode('');
    setNewEntryExtra('');
  };

  const syncImportEntities = (targetImp: DeclaracionImportacion): CustomDatabaseStore => {
    const enriched = extractCustomEntitiesFromImportacion(targetImp, activeDb);
    if (countCustomDatabaseItems(enriched) !== countCustomDatabaseItems(activeDb)) {
      persistDb(enriched);
    }
    return enriched;
  };

  const handleExportImportXml = (targetImp: DeclaracionImportacion, isActiveForm = false) => {
    if (onExportFullFromImport) {
      const saved = onExportFullFromImport(targetImp);
      if (isActiveForm) {
        setFormImp(saved);
      }
      setInfoDialog({
        title: 'XML Completo Exportado',
        body: 'Se guardaron todos los cambios realizados en Exportación, Importación, Correcciones y toda la Base de Datos dentro del archivo XML.',
      });
      return;
    }
    const enrichedDb = syncImportEntities(targetImp);
    const xml = generateImportacionXml(targetImp, { sessionUser, customDb: enrichedDb });
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${targetImp.noDeclaracion || 'DUA_IMPORTACION_SIGA'}.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleXmlUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseAnySigaXml(text, INITIAL_DUAS[0], file.name);
      if (parsed.error) {
        setErrors([parsed.error]);
        return;
      }
      const dbCount = countCustomDatabaseItems(parsed.customDb);
      if (dbCount > 0) {
        persistDb(mergeCustomDatabases(activeDb, parsed.customDb));
      }
      if (onImportFullPackage) {
        onImportFullPackage(parsed, file.name);
      }
      if (parsed.importaciones.length > 0) {
        setFormImp(parsed.importaciones[0]);
        setErrors([]);
        setInfoDialog({
          title: 'XML Importado Correctamente',
          body: `Se cargó la declaración desde "${file.name}" junto con ${dbCount} registro(s) de Base de Datos.`,
        });
      } else if (dbCount > 0 || parsed.duas.length > 0) {
        setErrors([]);
        setInfoDialog({
          title: 'Paquete XML Procesado',
          body: `Se cargaron ${dbCount} registro(s) en Base de Datos y ${parsed.duas.length} DUA(s) de Exportación.`,
        });
      } else {
        setErrors(['El archivo XML no contiene una declaración de importación o datos reconocibles.']);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleNewDraft = () => {
    setFormImp(createEmptyImportacion(sessionUser));
    setItemDraft(emptyItemDraft());
    setErrors([]);
    onResetNewDraft?.();
  };

  const handleSaveNewCatalogEntry = () => {
    const nombre = newEntryName.trim().toUpperCase();
    if (!nombre || !addingField) return;
    const code = newEntryCode.trim().toUpperCase() || `USR-${Date.now().toString().slice(-4)}`;

    if (addingField === 'admin') {
      const entry = {
        codigo: code,
        nombre,
        localizacion: newEntryExtra.trim() || 'República Dominicana',
        tipo: 'Marítima' as const,
        puertoDefault: 'DOHAI',
      };
      persistDb({ ...activeDb, administraciones: [entry, ...activeDb.administraciones] });
      setFormImp((p) => ({ ...p, adminCodigo: entry.codigo, adminNombre: entry.nombre }));
    } else if (addingField === 'regimen') {
      const entry = { codigo: code, nombre, descripcion: 'Régimen agregado por usuario' };
      persistDb({ ...activeDb, regimenes: [entry, ...activeDb.regimenes] });
      setFormImp((p) => ({ ...p, regimenCodigo: entry.codigo, regimenNombre: entry.nombre }));
    } else if (addingField === 'almacen') {
      const entry = {
        codigo: code,
        nombre,
        adminCodigo: formImp.adminCodigo || '10030',
        tipo: newEntryExtra.trim() || 'Depósito Fiscal',
      };
      persistDb({ ...activeDb, almacenes: [entry, ...activeDb.almacenes] });
      setFormImp((p) => ({ ...p, almacenCodigo: entry.codigo, almacenNombre: entry.nombre }));
    } else if (addingField === 'puerto') {
      const entry = {
        tipoPuertoUso: 'Terminal Marítimo' as const,
        codigoPuerto: code,
        nombrePuerto: nombre,
        codigoInternacional: code,
        nombreInternacional: nombre,
        paisCodigo: '214',
        paisNombre: 'REPÚBLICA DOMINICANA',
      };
      persistDb({ ...activeDb, puertos: [entry, ...activeDb.puertos] });
      setFormImp((p) => ({ ...p, puertoLlegadaCodigo: entry.codigoPuerto, puertoLlegadaNombre: entry.nombrePuerto }));
    } else if (addingField === 'acuerdo') {
      const entry = { codigo: code, nombre, descripcion: 'Acuerdo comercial agregado por usuario' };
      persistDb({ ...activeDb, acuerdos: [entry, ...activeDb.acuerdos] });
      setFormImp((p) => ({ ...p, acuerdoCodigo: entry.codigo, acuerdoNombre: entry.nombre }));
    } else if (addingField === 'proveedor') {
      const entry = {
        codigo: code,
        nombre,
        paisCodigo: formImp.proveedorPaisCodigo || '840',
        paisNombre: newEntryExtra.trim().toUpperCase() || formImp.proveedorPaisNombre || 'ESTADOS UNIDOS',
        taxId: newEntryCode.trim() || `TAX-${Date.now().toString().slice(-5)}`,
        direccion: 'REGISTRO MANUAL',
        email: '',
      };
      persistDb({ ...activeDb, proveedores: [entry, ...activeDb.proveedores] });
      setFormImp((p) => ({
        ...p,
        proveedorNombre: entry.nombre,
        proveedorPaisCodigo: entry.paisCodigo,
        proveedorPaisNombre: entry.paisNombre,
        proveedorTaxId: entry.taxId,
      }));
    } else if (addingField === 'pais-prov') {
      const entry = {
        codigo: code,
        nombre,
        iso2: (newEntryExtra.trim() || nombre.slice(0, 2)).toUpperCase(),
      };
      persistDb({ ...activeDb, paises: [entry, ...activeDb.paises] });
      setFormImp((p) => ({ ...p, proveedorPaisCodigo: entry.codigo, proveedorPaisNombre: entry.nombre }));
    }
    setAddingField(null);
  };

  // Search filters matching [wcIC010102] from Page 9 of the PDF
  const [filterAdmin, setFilterAdmin] = useState('');
  const [filterNoDecl, setFilterNoDecl] = useState('');
  const [filterImportador, setFilterImportador] = useState('');
  const [filterEstado, setFilterEstado] = useState<'ALL' | DuaStatus>('ALL');
  const [filterSC, setFilterSC] = useState('ALL');
  const [filterDocEmbarque, setFilterDocEmbarque] = useState('');
  const [filterContenedor, setFilterContenedor] = useState('');

  const filteredList = useMemo(() => {
    return importaciones.filter((imp) => {
      if (filterAdmin && !imp.adminCodigo.includes(filterAdmin) && !imp.adminNombre.toLowerCase().includes(filterAdmin.toLowerCase())) return false;
      if (filterNoDecl && !imp.noDeclaracion.toLowerCase().includes(filterNoDecl.toLowerCase())) return false;
      if (filterImportador && !imp.importadorNombre.toLowerCase().includes(filterImportador.toLowerCase()) && !imp.importadorDocNumero.includes(filterImportador)) return false;
      if (filterEstado !== 'ALL' && imp.estado !== filterEstado) return false;
      if (filterSC !== 'ALL' && imp.selectividad !== filterSC) return false;
      if (filterDocEmbarque && !imp.docEmbarque.toLowerCase().includes(filterDocEmbarque.toLowerCase())) return false;
      if (filterContenedor && !imp.noContenedor.toLowerCase().includes(filterContenedor.toLowerCase())) return false;
      return true;
    });
  }, [
    importaciones,
    filterAdmin,
    filterNoDecl,
    filterImportador,
    filterEstado,
    filterSC,
    filterDocEmbarque,
    filterContenedor,
  ]);

  const selectedDetail = useMemo(
    () => importaciones.find((i) => i.id === selectedId) || null,
    [importaciones, selectedId]
  );

  const isLocked = formImp.estado !== 'Temporal';
  const rncCheck = useMemo(
    () => validateRncOrCedula(formImp.importadorDocTipo, formImp.importadorDocNumero),
    [formImp.importadorDocTipo, formImp.importadorDocNumero]
  );

  const updateForm = <K extends keyof DeclaracionImportacion>(
    field: K,
    val: DeclaracionImportacion[K]
  ) => {
    setFormImp((prev) => recalculateImportTotals({ ...prev, [field]: val }));
  };

  const handleAddItem = () => {
    if (!itemDraft.codigoSA.trim() || !itemDraft.descripcion.trim() || itemDraft.fobTotalUsd <= 0) {
      setErrors(['Digite Código S.A., Descripción y Valor FOB (US$) mayor a 0 para agregar la partida.']);
      return;
    }
    setErrors([]);
    const newItem: ImportacionItem = {
      ...itemDraft,
      id: `imp-it-${Date.now()}`,
      sec: formImp.items.length + 1,
    };
    setFormImp((prev) => recalculateImportTotals({ ...prev, items: [...prev.items, newItem] }));
    setItemDraft(emptyItemDraft());
  };

  const handleDeleteItem = (id: string) => {
    const next = formImp.items
      .filter((i) => i.id !== id)
      .map((i, idx) => ({ ...i, sec: idx + 1 }));
    setFormImp((prev) => recalculateImportTotals({ ...prev, items: next }));
  };

  const handleGuardar = () => {
    setErrors([]);
    const toSave: DeclaracionImportacion = {
      ...formImp,
      noDeclaracion:
        formImp.noDeclaracion || generateImportDeclarationNumber(formImp.adminCodigo, importaciones),
      estado: 'Temporal',
    };
    syncImportEntities(toSave);
    const saved = onSaveTemporal(toSave);
    setFormImp(saved);
    setInfoDialog({
      title: 'Declaración de Importación Guardada (Temporal)',
      body: `Se guardó el borrador ${saved.noDeclaracion} y sus registros en Base de Datos. Puede seguir editándolo o presentarlo a la DGA.`,
    });
  };

  const handlePresentar = () => {
    const errs: string[] = [];
    if (!formImp.adminCodigo) errs.push('Administración Aduanera (*) es obligatoria.');
    if (!formImp.importadorNombre || !formImp.importadorDocNumero)
      errs.push('Nombre y RNC/CED del Importador (*) son obligatorios.');
    if (!formImp.proveedorNombre) errs.push('Proveedor Extranjero (*) es obligatorio.');
    if (!formImp.docEmbarque.trim()) errs.push('No. Doc. de Embarque (B/L o AWB) (*) es obligatorio.');
    if (formImp.items.length === 0) errs.push('Debe agregar al menos una partida arancelaria en Detalle.');

    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    setErrors([]);
    syncImportEntities(formImp);
    const presented = onPresentImport(formImp);
    setFormImp(presented);
    setInfoDialog({
      title: 'Declaración de Importación Presentada [wcIC010101]',
      body: `Se asignó el número ${presented.noDeclaracion}. Liquidación aduanera generada por RD$ ${formatMoney(presented.totalLiquidacionRd)} (incluye ITBIS Aduanas RD$ ${formatMoney(presented.itbisAduanasRd)} acreditable en IT-1).`,
    });
  };

  // DETAIL VIEW inside Search mode
  if (mode === 'search' && selectedDetail) {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs text-[#0B3B60] hover:underline inline-flex items-center gap-1 font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver a Buscar Importaciones [wcIC010102]
            </button>
            <h1 className="text-base font-bold text-slate-900 mt-0.5">
              Detalle Declaración de Importación — <span className="font-mono">{selectedDetail.noDeclaracion}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExportImportXml(selectedDetail)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar XML
            </button>
            {selectedDetail.estado === 'Temporal' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFormImp(selectedDetail);
                    setSelectedId(null);
                    onSwitchMode('register');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B60] hover:bg-[#092e4b] rounded"
                >
                  Editar / Presentar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteTemporal(selectedDetail.id);
                    setSelectedId(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded"
                >
                  Borrar
                </button>
              </>
            )}

            {selectedDetail.estado !== 'Temporal' && !selectedDetail.liquidacionPagada && (
              <button
                type="button"
                onClick={() => onPayLiquidation(selectedDetail.id, 'e-Banking Popular')}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded inline-flex items-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5" />
                Pagar Liquidación (RD$ {formatMoney(selectedDetail.totalLiquidacionRd)})
              </button>
            )}
          </div>
        </div>

        {/* Officer simulation bar */}
        {selectedDetail.estado !== 'Temporal' && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-semibold text-slate-900">Control de Levante y Selectividad DGA (Importación)</div>
              <div className="text-slate-600 mt-0.5">
                Estado: <strong>{selectedDetail.estado}</strong> · Canal S/C: <strong>{selectedDetail.selectividad}</strong> · Liquidación:{' '}
                <strong className={selectedDetail.liquidacionPagada ? 'text-emerald-700' : 'text-amber-700'}>
                  {selectedDetail.liquidacionPagada ? `PAGADA (${selectedDetail.referenciaPago})` : 'PENDIENTE DE PAGO'}
                </strong>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSimulateOfficerAction(selectedDetail.id, 'Inspeccionando')}
                className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded font-medium"
              >
                Asignar Aforo / Inspección Física
              </button>
              <button
                type="button"
                onClick={() => onSimulateOfficerAction(selectedDetail.id, 'Despacho Aprobado')}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-semibold inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Autorizar Levante (Despacho Aprobado)
              </button>
              <button
                type="button"
                onClick={() => onSimulateOfficerAction(selectedDetail.id, 'Rechazado')}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded font-semibold inline-flex items-center gap-1"
              >
                <XCircle className="w-3.5 h-3.5" />
                Rechazar
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1.5">
            <h3 className="font-bold text-[#0B3B60] uppercase border-b border-slate-200 pb-1">Importador & Proveedor</h3>
            <div className="font-semibold text-slate-900">{selectedDetail.importadorNombre}</div>
            <div>{selectedDetail.importadorDocTipo}: <span className="font-mono">{selectedDetail.importadorDocNumero}</span></div>
            <div className="text-slate-600">{selectedDetail.importadorDireccion}</div>
            <div className="pt-2 font-semibold text-slate-900">Proveedor: {selectedDetail.proveedorNombre}</div>
            <div>{selectedDetail.proveedorPaisNombre} · Tax ID: <span className="font-mono">{selectedDetail.proveedorTaxId}</span></div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1.5">
            <h3 className="font-bold text-[#0B3B60] uppercase border-b border-slate-200 pb-1">Logística y Aduana</h3>
            <div>Administración: <span className="font-mono">[{selectedDetail.adminCodigo}]</span> {selectedDetail.adminNombre}</div>
            <div>Régimen: <span className="font-mono">[{selectedDetail.regimenCodigo}]</span> {selectedDetail.regimenNombre}</div>
            <div>Acuerdo: {selectedDetail.acuerdoNombre}</div>
            <div>Doc. Embarque: <span className="font-mono font-semibold">{selectedDetail.docEmbarque}</span></div>
            <div>Almacén: {selectedDetail.almacenNombre}</div>
            <div>Contenedor: <span className="font-mono">{selectedDetail.noContenedor || 'Carga Suelta'}</span></div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1.5 font-mono tabular-nums">
            <h3 className="font-sans font-bold text-[#0B3B60] uppercase border-b border-slate-200 pb-1">Liquidación DGA & Crédito DGII</h3>
            <div className="flex justify-between"><span className="text-slate-500">Valor CIF (US$):</span><span>${formatMoney(selectedDetail.cifTotalUsd)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Valor CIF (RD$):</span><span>RD$ {formatMoney(selectedDetail.cifTotalRd)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Arancel (Gravamen):</span><span>RD$ {formatMoney(selectedDetail.arancelRd)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Selectivo (ISC):</span><span>RD$ {formatMoney(selectedDetail.iscRd)}</span></div>
            <div className="flex justify-between text-emerald-700 font-semibold"><span>ITBIS Aduanas (18% · IT-1):</span><span>RD$ {formatMoney(selectedDetail.itbisAduanasRd)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Tasa Servicio Aduanero:</span><span>RD$ {formatMoney(selectedDetail.tasaServicioRd)}</span></div>
            <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold text-[#0B3B60] text-sm">
              <span>Total Liquidado:</span>
              <span>RD$ {formatMoney(selectedDetail.totalLiquidacionRd)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SEARCH VIEW [wcIC010102] (matches Page 9 of the PDF!)
  if (mode === 'search') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-semibold text-[#0B3B60]">[wcIC010102] · e-Aduanas &gt; Importación</div>
            <h1 className="text-base font-bold text-slate-900">Buscar Información Declaración de Importación</h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormImp(createEmptyImportacion(sessionUser));
              onSwitchMode('register');
            }}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo
          </button>
        </div>

        {/* Filters mirroring Page 9 screenshot */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">No. de Declaración</label>
            <input
              type="text"
              value={filterNoDecl}
              onChange={(e) => setFilterNoDecl(e.target.value)}
              placeholder="Ej. 10030-IC01-..."
              className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1"><span className="text-red-600 font-bold mr-1">*</span>Administración</label>
            <input
              type="text"
              value={filterAdmin}
              onChange={(e) => setFilterAdmin(e.target.value)}
              placeholder="10030, 10150, 20050..."
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Importador (RNC / Nombre)</label>
            <input
              type="text"
              value={filterImportador}
              onChange={(e) => setFilterImportador(e.target.value)}
              placeholder="RNC o razón social..."
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Estado</label>
            <select
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value as 'ALL' | DuaStatus)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
            >
              <option value="ALL">=== Seleccione ===</option>
              <option value="Temporal">Temporal</option>
              <option value="Registrado/Aceptado">Registrado/Aceptado</option>
              <option value="Inspeccionando">Inspeccionando</option>
              <option value="Despacho Aprobado">Despacho Aprobado</option>
              <option value="Rechazado">Rechazado</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">S/C (Selectividad)</label>
            <select
              value={filterSC}
              onChange={(e) => setFilterSC(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
            >
              <option value="ALL">=== Seleccione ===</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Verde (Documental)">Verde (Documental)</option>
              <option value="Amarillo (Revisión)">Amarillo (Revisión)</option>
              <option value="Inspección física">Inspección física</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">No. Doc. de Embarque</label>
            <input
              type="text"
              value={filterDocEmbarque}
              onChange={(e) => setFilterDocEmbarque(e.target.value)}
              placeholder="B/L o AWB..."
              className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">No. de Contenedor</label>
            <input
              type="text"
              value={filterContenedor}
              onChange={(e) => setFilterContenedor(e.target.value)}
              placeholder="Ej. SUDU7829104"
              className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#65A30D] text-white">
                <tr>
                  <th className="px-3 py-2.5">Sec.</th>
                  <th className="px-3 py-2.5">No. de Declaración</th>
                  <th className="px-3 py-2.5">Fecha</th>
                  <th className="px-3 py-2.5">Administración</th>
                  <th className="px-3 py-2.5">Régimen</th>
                  <th className="px-3 py-2.5">Importador</th>
                  <th className="px-3 py-2.5">S/C</th>
                  <th className="px-3 py-2.5">Estado</th>
                  <th className="px-3 py-2.5 text-right">Liquidación (RD$)</th>
                  <th className="px-3 py-2.5 text-right">Ver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredList.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                      Ningunos Datos de Resultado.
                    </td>
                  </tr>
                ) : (
                  filteredList.map((imp, idx) => (
                    <tr
                      key={imp.id}
                      onClick={() => setSelectedId(imp.id)}
                      className="hover:bg-sky-50/70 cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2.5 font-mono tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-[#0B3B60] whitespace-nowrap">{imp.noDeclaracion}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{imp.fechaDeclaracion}</td>
                      <td className="px-3 py-2.5">{imp.adminNombre}</td>
                      <td className="px-3 py-2.5">{imp.regimenNombre}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{imp.importadorNombre}</td>
                      <td className="px-3 py-2.5">{imp.selectividad}</td>
                      <td className="px-3 py-2.5 font-semibold">{imp.estado}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">RD$ {formatMoney(imp.totalLiquidacionRd)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(imp.id);
                          }}
                          className="inline-flex items-center gap-1 text-[#0B3B60] hover:underline font-medium"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detalle
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // REGISTER VIEW [wcIC010101]
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-semibold text-[#0B3B60]">[wcIC010101] · Modo Importador</span>
            <span>·</span>
            <span>Estado: <strong className="text-slate-800">{formImp.estado}</strong></span>
            {formImp.noDeclaracion && (
              <>
                <span>·</span>
                <span className="font-mono font-semibold text-slate-800">{formImp.noDeclaracion}</span>
              </>
            )}
          </div>
          <h1 className="text-base font-bold text-slate-900 mt-0.5">
            Registrar Declaración de Importación (DUA) y Liquidación de Tributos DGA
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={xmlFileRef}
            type="file"
            accept=".xml,text/xml"
            onChange={handleXmlUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleNewDraft}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded flex items-center gap-1.5"
          >
            <Eraser className="w-3.5 h-3.5" />
            Nuevo
          </button>
          <button
            type="button"
            onClick={() => xmlFileRef.current?.click()}
            disabled={isLocked}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B60] hover:bg-[#092e4b] disabled:opacity-50 rounded flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar XML
          </button>
          <button
            type="button"
            onClick={() => handleExportImportXml(formImp, true)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar XML
          </button>
          <button
            type="button"
            onClick={handleGuardar}
            disabled={isLocked}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B3B60] hover:bg-[#092e4b] disabled:opacity-50 rounded flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Guardar
          </button>
          <button
            type="button"
            onClick={handlePresentar}
            disabled={isLocked}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-50 rounded flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Presentar
          </button>
          {isLocked && !formImp.liquidacionPagada && (
            <button
              type="button"
              onClick={() => {
                onPayLiquidation(formImp.id, 'e-Banking Popular');
                setFormImp((p) => ({ ...p, liquidacionPagada: true, referenciaPago: 'LIQ-PAGO-OK' }));
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded flex items-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pagar RD$ {formatMoney(formImp.totalLiquidacionRd)}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSwitchMode('search')}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded flex items-center gap-1.5"
          >
            <List className="w-3.5 h-3.5" />
            Listado [wcIC010102]
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 text-xs text-red-900 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            Campos obligatorios o validaciones pendientes
          </div>
          <ul className="list-disc pl-5">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Cabecera Importación */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 text-xs font-bold text-[#0B3B60] uppercase">
          Datos Generales — Declaración de Importación
        </div>
        <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-medium text-slate-700"><span className="text-red-600 font-bold mr-1">*</span>Administración</label>
            <div className="col-span-8 flex items-center gap-1.5">
              <select
                value={formImp.adminCodigo}
                disabled={isLocked}
                onChange={(e) => {
                  const found = allAdmins.find((a) => a.codigo === e.target.value);
                  if (found) {
                    setFormImp((p) => ({
                      ...p,
                      adminCodigo: found.codigo,
                      adminNombre: found.nombre,
                    }));
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              >
                {allAdmins.map((a) => (
                  <option key={`${a.codigo}-${a.nombre}`} value={a.codigo}>
                    [{a.codigo}] {a.nombre}
                  </option>
                ))}
              </select>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => openAddField('admin')}
                  title="Agregar nueva administración"
                  className="px-2 py-1.5 text-[11px] font-semibold text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded whitespace-nowrap"
                >
                  + Nuevo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-medium text-slate-700"><span className="text-red-600 font-bold mr-1">*</span>Régimen Importación</label>
            <div className="col-span-8 flex items-center gap-1.5">
              <select
                value={formImp.regimenCodigo}
                disabled={isLocked}
                onChange={(e) => {
                  const found = allRegimenes.find((r) => r.codigo === e.target.value);
                  if (found) {
                    setFormImp((p) => ({ ...p, regimenCodigo: found.codigo, regimenNombre: found.nombre }));
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              >
                {allRegimenes.map((r) => (
                  <option key={`${r.codigo}-${r.nombre}`} value={r.codigo}>
                    [{r.codigo}] {r.nombre}
                  </option>
                ))}
              </select>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => openAddField('regimen')}
                  title="Agregar nuevo régimen"
                  className="px-2 py-1.5 text-[11px] font-semibold text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded whitespace-nowrap"
                >
                  + Nuevo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-medium text-slate-700"><span className="text-red-600 font-bold mr-1">*</span>Doc. Embarque (B/L)</label>
            <input
              type="text"
              value={formImp.docEmbarque}
              disabled={isLocked}
              onChange={(e) => updateForm('docEmbarque', e.target.value.toUpperCase())}
              placeholder="Ej. MSCU918274620"
              className="col-span-8 px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
            />
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-medium text-slate-700">Almacén / Depósito</label>
            <div className="col-span-8 flex items-center gap-1.5">
              <select
                value={formImp.almacenCodigo}
                disabled={isLocked}
                onChange={(e) => {
                  const found = allAlmacenes.find((a) => a.codigo === e.target.value);
                  if (found) {
                    setFormImp((p) => ({ ...p, almacenCodigo: found.codigo, almacenNombre: found.nombre }));
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              >
                {allAlmacenes.map((a) => (
                  <option key={`${a.codigo}-${a.nombre}`} value={a.codigo}>
                    {a.nombre}
                  </option>
                ))}
              </select>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => openAddField('almacen')}
                  title="Agregar nuevo almacén"
                  className="px-2 py-1.5 text-[11px] font-semibold text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded whitespace-nowrap"
                >
                  + Nuevo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-medium text-slate-700">Puerto de Llegada RD</label>
            <div className="col-span-8 flex items-center gap-1.5">
              <select
                value={formImp.puertoLlegadaCodigo}
                disabled={isLocked}
                onChange={(e) => {
                  const found = allPuertos.find((p) => p.codigoPuerto === e.target.value);
                  if (found) {
                    setFormImp((p) => ({ ...p, puertoLlegadaCodigo: found.codigoPuerto, puertoLlegadaNombre: found.nombrePuerto }));
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              >
                {allPuertos.map((p) => (
                  <option key={`${p.codigoPuerto}-${p.nombrePuerto}`} value={p.codigoPuerto}>
                    [{p.codigoPuerto}] {p.nombrePuerto} ({p.tipoPuertoUso})
                  </option>
                ))}
              </select>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => openAddField('puerto')}
                  title="Agregar nuevo puerto"
                  className="px-2 py-1.5 text-[11px] font-semibold text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded whitespace-nowrap"
                >
                  + Nuevo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-medium text-slate-700">Acuerdo Preferencial</label>
            <div className="col-span-8 flex items-center gap-1.5">
              <select
                value={formImp.acuerdoCodigo}
                disabled={isLocked}
                onChange={(e) => {
                  const found = allAcuerdos.find((a) => a.codigo === e.target.value);
                  if (found) {
                    setFormImp((p) => ({ ...p, acuerdoCodigo: found.codigo, acuerdoNombre: found.nombre }));
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              >
                {allAcuerdos.map((a) => (
                  <option key={`${a.codigo}-${a.nombre}`} value={a.codigo}>
                    {a.nombre}
                  </option>
                ))}
              </select>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => openAddField('acuerdo')}
                  title="Agregar nuevo acuerdo"
                  className="px-2 py-1.5 text-[11px] font-semibold text-[#0B3B60] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded whitespace-nowrap"
                >
                  + Nuevo
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Importador & Proveedor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex items-center justify-between">
            <h2 className="font-bold text-[#0B3B60] uppercase">Importador (Autocompletado por Perfil)</h2>
            <span className="text-[11px] text-slate-500">Perfil activo: {sessionUser.perfil}</span>
          </div>
          <div className="p-4 space-y-2.5">
            {!isLocked && (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Cargar desde Base de Datos (RNCs guardados)</label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const found = allEmpresasRnc.find((r) => `${r.documentoNumero}|${r.nombre}` === e.target.value);
                    if (found) {
                      setFormImp((prev) => ({
                        ...prev,
                        importadorNombre: found.nombre,
                        importadorDocTipo: found.documentoTipo,
                        importadorDocNumero: found.documentoNumero,
                        importadorDireccion: found.direccion,
                        importadorEmail: found.email,
                      }));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="">-- Seleccionar RNC de Base de Datos o escribir manualmente --</option>
                  {allEmpresasRnc.map((emp) => (
                    <option key={`${emp.codigo}-${emp.documentoNumero}-${emp.nombre}`} value={`${emp.documentoNumero}|${emp.nombre}`}>
                      [{emp.documentoNumero}] {emp.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block font-medium text-slate-700 mb-1"><span className="text-red-600 font-bold mr-1">*</span>Nombre / Razón Social</label>
              <input
                type="text"
                value={formImp.importadorNombre}
                disabled={isLocked}
                onChange={(e) => updateForm('importadorNombre', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1"><span className="text-red-600 font-bold mr-1">*</span>RNC / Cédula</label>
              <div className="flex gap-1.5">
                <select
                  value={formImp.importadorDocTipo}
                  disabled={isLocked}
                  onChange={(e) => updateForm('importadorDocTipo', e.target.value as 'RNC' | 'CED')}
                  className="w-20 px-2 py-1.5 border border-slate-300 rounded bg-white font-mono"
                >
                  <option value="RNC">RNC</option>
                  <option value="CED">CED</option>
                </select>
                <input
                  type="text"
                  value={formImp.importadorDocNumero}
                  disabled={isLocked}
                  onChange={(e) => updateForm('importadorDocNumero', e.target.value)}
                  className="flex-1 px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
              {formImp.importadorDocNumero && (
                <p className={`text-[11px] mt-1 ${rncCheck.valid ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {rncCheck.message}
                </p>
              )}
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">No. Contenedor / Chasis</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={formImp.noContenedor}
                  disabled={isLocked}
                  onChange={(e) => updateForm('noContenedor', e.target.value.toUpperCase())}
                  placeholder="Contenedor (ej. SUDU7829104)"
                  className="flex-1 px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
                <input
                  type="text"
                  value={formImp.noChasis}
                  disabled={isLocked}
                  onChange={(e) => updateForm('noChasis', e.target.value.toUpperCase())}
                  placeholder="Chasis (si aplica)"
                  className="w-36 px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-slate-100 border-b border-slate-200 px-4 py-2">
            <h2 className="font-bold text-[#0B3B60] uppercase">Proveedor / Embarcador Extranjero</h2>
          </div>
          <div className="p-4 space-y-2.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-slate-700">Seleccionar Proveedor Conocido</label>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => openAddField('proveedor')}
                    className="text-[11px] font-semibold text-[#0B3B60] hover:underline"
                  >
                    + Agregar Nuevo Proveedor al Catálogo
                  </button>
                )}
              </div>
              <select
                disabled={isLocked}
                onChange={(e) => {
                  const found = allProveedores.find((p) => p.codigo === e.target.value);
                  if (found) {
                    setFormImp((prev) => ({
                      ...prev,
                      proveedorNombre: found.nombre,
                      proveedorPaisCodigo: found.paisCodigo,
                      proveedorPaisNombre: found.paisNombre,
                      proveedorTaxId: found.taxId,
                    }));
                  }
                }}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              >
                <option value="">-- Elegir proveedor o escribir uno nuevo abajo --</option>
                {allProveedores.map((p) => (
                  <option key={`${p.codigo}-${p.nombre}`} value={p.codigo}>
                    {p.nombre} ({p.paisNombre})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1"><span className="text-red-600 font-bold mr-1">*</span>Nombre Proveedor</label>
              <input
                type="text"
                value={formImp.proveedorNombre}
                disabled={isLocked}
                onChange={(e) => updateForm('proveedorNombre', e.target.value)}
                placeholder="Digite o agregue cualquier proveedor..."
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-slate-700">País Procedencia</label>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => openAddField('pais-prov')}
                      className="text-[11px] font-semibold text-[#0B3B60] hover:underline"
                    >
                      + Nuevo
                    </button>
                  )}
                </div>
                <select
                  value={formImp.proveedorPaisNombre}
                  disabled={isLocked}
                  onChange={(e) => {
                    const found = allPaises.find((pa) => pa.nombre === e.target.value);
                    if (found) {
                      setFormImp((p) => ({
                        ...p,
                        proveedorPaisCodigo: found.codigo,
                        proveedorPaisNombre: found.nombre,
                      }));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                >
                  {!allPaises.some((pa) => pa.nombre === formImp.proveedorPaisNombre) && formImp.proveedorPaisNombre && (
                    <option value={formImp.proveedorPaisNombre}>{formImp.proveedorPaisNombre}</option>
                  )}
                  {allPaises.map((pa) => (
                    <option key={`${pa.codigo}-${pa.nombre}`} value={pa.nombre}>
                      {pa.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Puerto Embarque</label>
                <input
                  type="text"
                  value={formImp.puertoEmbarque}
                  disabled={isLocked}
                  onChange={(e) => updateForm('puertoEmbarque', e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Partidas Arancelarias con Arancel & ISC */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
        <div className="bg-slate-100 border-b border-slate-200 px-4 py-2 flex items-center justify-between">
          <h2 className="font-bold text-[#0B3B60] uppercase">Partidas Arancelarias (S.A.) y Tasas de Importación</h2>
        </div>
        <div className="p-4 space-y-3">
          {!isLocked && (
            <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5 bg-slate-50 border border-slate-200 rounded p-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">* Código S.A.</label>
                <input
                  type="text"
                  value={itemDraft.codigoSA}
                  onChange={(e) => setItemDraft((p) => ({ ...p, codigoSA: e.target.value }))}
                  className="w-full px-2 py-1.5 font-mono border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">* Descripción Mercancía</label>
                <input
                  type="text"
                  value={itemDraft.descripcion}
                  onChange={(e) => setItemDraft((p) => ({ ...p, descripcion: e.target.value }))}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">* FOB Total (US$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={itemDraft.fobTotalUsd}
                  onChange={(e) => setItemDraft((p) => ({ ...p, fobTotalUsd: Number(e.target.value) }))}
                  className="w-full px-2 py-1.5 font-mono border border-slate-300 rounded bg-white text-right"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Arancel % / ISC %</label>
                <div className="flex gap-1">
                  <select
                    value={itemDraft.tasaArancelPct}
                    onChange={(e) => setItemDraft((p) => ({ ...p, tasaArancelPct: Number(e.target.value) }))}
                    className="w-1/2 px-1.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                  >
                    <option value={0}>0%</option>
                    <option value={3}>3%</option>
                    <option value={8}>8%</option>
                    <option value={14}>14%</option>
                    <option value={20}>20%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={itemDraft.tasaIscPct}
                    onChange={(e) => setItemDraft((p) => ({ ...p, tasaIscPct: Number(e.target.value) }))}
                    placeholder="ISC%"
                    className="w-1/2 px-1.5 py-1.5 font-mono border border-slate-300 rounded bg-white text-right"
                  />
                </div>
              </div>
              <div className="flex flex-col justify-between">
                <label className="flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemDraft.aplicaPreferencia}
                    onChange={(e) => setItemDraft((p) => ({ ...p, aplicaPreferencia: e.target.checked }))}
                  />
                  DR-CAFTA (0%)
                </label>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full py-1.5 bg-[#65A30D] hover:bg-[#4D7C0F] text-white font-semibold rounded"
                >
                  + Agregar Partida
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#65A30D] text-white">
                <tr>
                  <th className="px-3 py-2">Sec.</th>
                  <th className="px-3 py-2">Código S.A.</th>
                  <th className="px-3 py-2">Descripción</th>
                  <th className="px-3 py-2 text-right">FOB (US$)</th>
                  <th className="px-3 py-2 text-right">Arancel</th>
                  <th className="px-3 py-2 text-right">ISC</th>
                  {!isLocked && <th className="px-3 py-2 text-right">Acción</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {formImp.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-5 text-center text-slate-500">
                      Agregue una o más partidas para calcular automáticamente el Arancel, ISC e ITBIS (18%) en Aduanas.
                    </td>
                  </tr>
                ) : (
                  formImp.items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2 font-mono">{it.sec}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-[#0B3B60]">{it.codigoSA}</td>
                      <td className="px-3 py-2">{it.descripcion}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">${formatMoney(it.fobTotalUsd)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {it.aplicaPreferencia ? '0% (Acuerdo)' : `${it.tasaArancelPct}%`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{it.tasaIscPct}%</td>
                      {!isLocked && (
                        <td className="px-3 py-2 text-right">
                          <button type="button" onClick={() => handleDeleteItem(it.id)} className="text-red-600 hover:underline inline-flex items-center gap-1">
                            <Trash2 className="w-3.5 h-3.5" />
                            Borrar
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Valor CIF & Simulador de Liquidación Aduanera (DGA + DGII) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="font-bold text-[#0B3B60] uppercase border-b border-slate-200 pb-1.5">
            Flete, Seguro y Tasa de Cambio (Base CIF)
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">FOB Total (US$)</label>
              <input type="text" readOnly value={`$${formatMoney(formImp.fobTotalUsd)}`} className="w-full px-2.5 py-1.5 font-mono bg-slate-50 border border-slate-300 rounded text-right" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tasa Cambio (RD$)</label>
              <input type="number" step="0.01" disabled={isLocked} value={formImp.tasaCambio} onChange={(e) => updateForm('tasaCambio', Number(e.target.value))} className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded text-right bg-white" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Flete Internacional (US$)</label>
              <input type="number" step="0.01" disabled={isLocked} value={formImp.fleteUsd} onChange={(e) => updateForm('fleteUsd', Number(e.target.value))} className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded text-right bg-white" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Seguro (US$)</label>
              <input type="number" step="0.01" disabled={isLocked} value={formImp.seguroUsd} onChange={(e) => updateForm('seguroUsd', Number(e.target.value))} className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded text-right bg-white" />
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5 flex justify-between font-mono tabular-nums">
            <span className="font-sans text-slate-600">Valor CIF Aduanero:</span>
            <span className="font-bold text-[#0B3B60]">US$ {formatMoney(formImp.cifTotalUsd)} · RD$ {formatMoney(formImp.cifTotalRd)}</span>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
          <h2 className="font-bold text-[#0B3B60] uppercase border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
            <Calculator className="w-4 h-4" />
            Liquidación de Gravámenes DGA & Crédito DGII (IT-1 / 606)
          </h2>
          <div className="space-y-1.5 font-mono tabular-nums">
            <div className="flex justify-between"><span className="font-sans text-slate-600">Arancel (Gravamen Aduanero):</span><span>RD$ {formatMoney(formImp.arancelRd)}</span></div>
            <div className="flex justify-between"><span className="font-sans text-slate-600">Impuesto Selectivo al Consumo (ISC):</span><span>RD$ {formatMoney(formImp.iscRd)}</span></div>
            <div className="flex justify-between"><span className="font-sans text-slate-600">Base Imponible ITBIS (CIF + Arancel + ISC):</span><span>RD$ {formatMoney(formImp.baseItbisRd)}</span></div>
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span className="font-sans">ITBIS en Aduanas (18% · Deducible en IT-1 DGII):</span>
              <span>RD$ {formatMoney(formImp.itbisAduanasRd)}</span>
            </div>
            <div className="flex justify-between"><span className="font-sans text-slate-600">Tasa por Servicio Aduanero (TSA):</span><span>RD$ {formatMoney(formImp.tasaServicioRd)}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-[#0B3B60]">
              <span className="font-sans">Total Liquidación a Pagar DGA:</span>
              <span>RD$ {formatMoney(formImp.totalLiquidacionRd)}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 pt-1">
            Nota DGII: El ITBIS pagado en la DUA de Importación se reporta en el Formato 606 (o Anexo A del IT-1) como ITBIS Pagado en Importaciones para rebajar su ITBIS a pagar.
          </p>
        </section>
      </div>

      {addingField && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-300 rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[#0B3B60] text-white px-4 py-3 text-sm font-semibold">
              Agregar Nuevo Dato al Catálogo de Importación
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  <span className="text-red-600 font-bold mr-1">*</span>Nombre
                </label>
                <input
                  type="text"
                  value={newEntryName}
                  onChange={(e) => setNewEntryName(e.target.value)}
                  placeholder="Escriba el nombre..."
                  autoFocus
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Código / Tax ID (opcional)</label>
                  <input
                    type="text"
                    value={newEntryCode}
                    onChange={(e) => setNewEntryCode(e.target.value)}
                    placeholder="Auto si se omite"
                    className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">País / Detalle (opcional)</label>
                  <input
                    type="text"
                    value={newEntryExtra}
                    onChange={(e) => setNewEntryExtra(e.target.value)}
                    placeholder="Ej. ESTADOS UNIDOS"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
              </div>
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingField(null)}
                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveNewCatalogEntry}
                disabled={!newEntryName.trim()}
                className="px-4 py-1.5 bg-[#15803D] hover:bg-[#166534] disabled:opacity-50 text-white text-xs font-semibold rounded"
              >
                Guardar y Seleccionar
              </button>
            </div>
          </div>
        </div>
      )}

      {infoDialog && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-300 rounded-lg shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-[#0B3B60] text-white px-4 py-3 text-sm font-semibold">
              {infoDialog.title}
            </div>
            <div className="p-5 text-xs text-slate-700 leading-relaxed">{infoDialog.body}</div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setInfoDialog(null)}
                className="px-4 py-1.5 bg-[#0B3B60] text-white text-xs font-semibold rounded"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
