import { CustomDatabaseStore } from '../types/siga';

export const CUSTOM_DATABASE_STORAGE_KEY = 'siga_custom_database_v1';
const LEGACY_LOOKUP_KEY = 'siga_custom_catalogs_v1';
const LEGACY_IMPORT_KEY = 'siga_custom_import_catalogs_v1';

export const EMPTY_CUSTOM_DATABASE: CustomDatabaseStore = {
  rncsEmpresas: [],
  administraciones: [],
  puertos: [],
  paises: [],
  transportistas: [],
  compradores: [],
  proveedores: [],
  almacenes: [],
  regimenes: [],
  acuerdos: [],
  codigosSa: [],
  productos: [],
  certificados: [],
};

function dedupeBy<T>(items: T[], keyFn: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = keyFn(item).trim().toLowerCase();
    if (!key) continue;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

export function mergeCustomDatabases(
  base: CustomDatabaseStore,
  incoming: Partial<CustomDatabaseStore>
): CustomDatabaseStore {
  return {
    rncsEmpresas: dedupeBy(
      [...(incoming.rncsEmpresas || []), ...(base.rncsEmpresas || [])],
      (x) => `${x.documentoNumero}|${x.nombre}`
    ),
    administraciones: dedupeBy(
      [...(incoming.administraciones || []), ...(base.administraciones || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    puertos: dedupeBy(
      [...(incoming.puertos || []), ...(base.puertos || [])],
      (x) => `${x.codigoPuerto}|${x.nombrePuerto}`
    ),
    paises: dedupeBy(
      [...(incoming.paises || []), ...(base.paises || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    transportistas: dedupeBy(
      [...(incoming.transportistas || []), ...(base.transportistas || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    compradores: dedupeBy(
      [...(incoming.compradores || []), ...(base.compradores || [])],
      (x) => `${x.documentoNumero}|${x.nombre}`
    ),
    proveedores: dedupeBy(
      [...(incoming.proveedores || []), ...(base.proveedores || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    almacenes: dedupeBy(
      [...(incoming.almacenes || []), ...(base.almacenes || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    regimenes: dedupeBy(
      [...(incoming.regimenes || []), ...(base.regimenes || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    acuerdos: dedupeBy(
      [...(incoming.acuerdos || []), ...(base.acuerdos || [])],
      (x) => `${x.codigo}|${x.nombre}`
    ),
    codigosSa: dedupeBy(
      [...(incoming.codigosSa || []), ...(base.codigosSa || [])],
      (x) => `${x.codigo}|${x.categoria}`
    ),
    productos: dedupeBy(
      [...(incoming.productos || []), ...(base.productos || [])],
      (x) => `${x.codigoProducto}|${x.nombreProducto}`
    ),
    certificados: dedupeBy(
      [...(incoming.certificados || []), ...(base.certificados || [])],
      (x) => `${x.secuencia}|${x.noCertificado}`
    ),
  };
}

export function loadCustomDatabase(): CustomDatabaseStore {
  let result: CustomDatabaseStore = { ...EMPTY_CUSTOM_DATABASE };
  try {
    const raw = localStorage.getItem(CUSTOM_DATABASE_STORAGE_KEY);
    if (raw) {
      result = mergeCustomDatabases(EMPTY_CUSTOM_DATABASE, JSON.parse(raw));
    }
    // Migrate legacy keys if present
    const legacyLookup = localStorage.getItem(LEGACY_LOOKUP_KEY);
    if (legacyLookup) {
      const parsed = JSON.parse(legacyLookup);
      result = mergeCustomDatabases(result, {
        rncsEmpresas: parsed.exportador || [],
        administraciones: parsed.admin || [],
        puertos: parsed.puerto || [],
        paises: parsed.pais || [],
        transportistas: parsed.transportista || [],
        compradores: parsed.comprador || [],
        regimenes: parsed.regimen || [],
        acuerdos: parsed.acuerdo || [],
        codigosSa: parsed.codigoSa || [],
        productos: parsed.producto || [],
        certificados: parsed.certificado || [],
      });
    }
    const legacyImport = localStorage.getItem(LEGACY_IMPORT_KEY);
    if (legacyImport) {
      const parsedImp = JSON.parse(legacyImport);
      result = mergeCustomDatabases(result, {
        administraciones: parsedImp.admins || [],
        regimenes: parsedImp.regimenes || [],
        almacenes: parsedImp.almacenes || [],
        puertos: parsedImp.puertos || [],
        acuerdos: parsedImp.acuerdos || [],
        proveedores: parsedImp.proveedores || [],
        paises: parsedImp.paises || [],
      });
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

export function saveCustomDatabase(db: CustomDatabaseStore): void {
  try {
    localStorage.setItem(CUSTOM_DATABASE_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage errors
  }
}

export function countCustomDatabaseItems(db: CustomDatabaseStore): number {
  return (
    db.rncsEmpresas.length +
    db.administraciones.length +
    db.puertos.length +
    db.paises.length +
    db.transportistas.length +
    db.compradores.length +
    db.proveedores.length +
    db.almacenes.length +
    db.regimenes.length +
    db.acuerdos.length +
    db.codigosSa.length +
    db.productos.length +
    db.certificados.length
  );
}
