import {
  AduaneroProfile,
  AlmacenInfo,
  AdministracionAduana,
  AcuerdoComercial,
  CargaEntradaRegistro,
  CertificadoOrigenCatalogo,
  CodigoSA,
  CompradorInfo,
  ContenedorItem,
  CustomDatabaseStore,
  DeclaracionDUA,
  DeclaracionImportacion,
  DetalleMercanciaItem,
  DocumentoAdjuntoItem,
  EmpresaTransportista,
  ExportadorInfo,
  ImportacionItem,
  PaisInfo,
  ProductoCatalogo,
  ProveedorExtranjero,
  PuertoInfo,
  RegimenAduanero,
  SessionUser,
  SolicitudCorreccion,
  StudentReviewInfo,
} from '../types/siga';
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
import { countCustomDatabaseItems, EMPTY_CUSTOM_DATABASE, mergeCustomDatabases } from './customDatabase';

export function formatMoney(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function getTodayDdMmYyyy(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function getCurrentYyMm(): string {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yy}${mm}`;
}

export function generateDeclarationNumber(adminCodigo: string, existingDuas: DeclaracionDUA[]): string {
  const code = adminCodigo || '10030';
  const yymm = getCurrentYyMm();
  const prefix = `${code}-EC01-${yymm}-`;
  let maxSeq = 189;
  for (const dua of existingDuas) {
    if (dua.noDeclaracion.startsWith(prefix)) {
      const tail = parseInt(dua.noDeclaracion.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(6, '0')}`;
}

export function generateImportDeclarationNumber(
  adminCodigo: string,
  existingImports: DeclaracionImportacion[]
): string {
  const code = adminCodigo || '10030';
  const yymm = getCurrentYyMm();
  const prefix = `${code}-IC01-${yymm}-`;
  let maxSeq = 287;
  for (const imp of existingImports) {
    if (imp.noDeclaracion.startsWith(prefix)) {
      const tail = parseInt(imp.noDeclaracion.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(6, '0')}`;
}

export function recalculateImportTotals(imp: DeclaracionImportacion): DeclaracionImportacion {
  const fobTotalUsd = Number(
    imp.items.reduce((acc, item) => acc + Number(item.fobTotalUsd || 0), 0).toFixed(2)
  );
  const fleteUsd = Number(imp.fleteUsd || 0);
  const seguroUsd = Number(imp.seguroUsd || 0);
  const otrosGastosUsd = Number(imp.otrosGastosUsd || 0);
  const tasaCambio = Number(imp.tasaCambio || 60.2);

  const cifTotalUsd = Number((fobTotalUsd + fleteUsd + seguroUsd + otrosGastosUsd).toFixed(2));
  const cifTotalRd = Number((cifTotalUsd * tasaCambio).toFixed(2));

  // Distribute freight/insurance proportionally across items to compute exact Arancel & ISC in RD$
  let arancelRd = 0;
  let iscRd = 0;
  for (const item of imp.items) {
    const share = fobTotalUsd > 0 ? Number(item.fobTotalUsd || 0) / fobTotalUsd : 0;
    const itemCifRd = cifTotalRd * share;
    const effectiveArancelPct = item.aplicaPreferencia ? 0 : Number(item.tasaArancelPct || 0);
    const itemArancel = itemCifRd * (effectiveArancelPct / 100);
    const itemIsc = (itemCifRd + itemArancel) * (Number(item.tasaIscPct || 0) / 100);
    arancelRd += itemArancel;
    iscRd += itemIsc;
  }

  arancelRd = Number(arancelRd.toFixed(2));
  iscRd = Number(iscRd.toFixed(2));
  const baseItbisRd = Number((cifTotalRd + arancelRd + iscRd).toFixed(2));
  const itbisAduanasRd = Number((baseItbisRd * 0.18).toFixed(2));
  const tasaServicioRd = Number(imp.tasaServicioRd ?? 1500);
  const totalLiquidacionRd = Number((arancelRd + iscRd + itbisAduanasRd + tasaServicioRd).toFixed(2));

  return {
    ...imp,
    fobTotalUsd,
    cifTotalUsd,
    cifTotalRd,
    arancelRd,
    iscRd,
    baseItbisRd,
    itbisAduanasRd,
    tasaServicioRd,
    totalLiquidacionRd,
  };
}

export function generateCargoEntryNumber(existingNumbers: string[]): string {
  const yymm = getCurrentYyMm();
  const prefix = `EGED-${yymm}-`;
  let maxSeq = 14;
  for (const num of existingNumbers) {
    if (num.startsWith(prefix)) {
      const tail = parseInt(num.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(6, '0')}`;
}

export function generateCorrectionNumber(adminCodigo: string, existingNumbers: string[]): string {
  const code = adminCodigo || '10030';
  const yymm = getCurrentYyMm();
  const prefix = `${code}-EC02-${yymm}-`;
  let maxSeq = 26;
  for (const num of existingNumbers) {
    if (num.startsWith(prefix)) {
      const tail = parseInt(num.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(6, '0')}`;
}

export interface RncValidationResult {
  valid: boolean;
  isManualDemo: boolean;
  message: string;
}

export function validateRncOrCedula(docTipo: 'RNC' | 'CED', raw: string): RncValidationResult {
  const clean = raw.replace(/[^0-9]/g, '');
  if (!clean) {
    return { valid: false, isManualDemo: false, message: 'Debe ingresar un número de identificación.' };
  }
  if (docTipo === 'RNC') {
    if (clean.length === 9) {
      return {
        valid: true,
        isManualDemo: false,
        message: 'RNC de 9 dígitos válido (cualquier combinación numérica de 9 dígitos permitida).',
      };
    }
    return {
      valid: false,
      isManualDemo: false,
      message: `El RNC debe contener exactamente 9 dígitos numéricos (ingresados: ${clean.length}).`,
    };
  }

  // CEDULA 11 digitos (o 10 dígitos de práctica del manual)
  if (clean.length === 11 || clean === '0909090909' || clean === '0987654321') {
    return {
      valid: true,
      isManualDemo: clean.length !== 11,
      message:
        clean.length === 11
          ? 'Cédula de 11 dígitos válida.'
          : 'Identificador de ejemplo del Manual Oficial SIGA DGA (válido para práctica).',
    };
  }
  return {
    valid: false,
    isManualDemo: false,
    message: `La Cédula debe tener 11 dígitos numéricos (ingresados: ${clean.length}).`,
  };
}

export interface NcfValidationResult {
  valid: boolean;
  tipo: 'E46' | 'B16' | 'E32' | 'B02' | 'DESCONOCIDO';
  severity: 'ok' | 'warning' | 'error';
  message: string;
}

export function validateEcfOrNcf(raw: string): NcfValidationResult {
  const clean = raw.trim().toUpperCase();
  if (!clean) {
    return {
      valid: false,
      tipo: 'DESCONOCIDO',
      severity: 'error',
      message: 'Ingrese un e-CF (E46...) o NCF (B16...) para validar ante DGII.',
    };
  }
  if (/^E46\d{10}$/.test(clean)) {
    return {
      valid: true,
      tipo: 'E46',
      severity: 'ok',
      message: 'e-CF Tipo 46 válido (Comprobante Electrónico para Exportaciones · ITBIS 0%).',
    };
  }
  if (/^B16\d{8}$/.test(clean)) {
    return {
      valid: true,
      tipo: 'B16',
      severity: 'ok',
      message: 'NCF Tipo 16 válido (Comprobante de Exportaciones tradicional · ITBIS 0%).',
    };
  }
  if (/^E32\d{10}$/.test(clean) || /^B02\d{8}$/.test(clean)) {
    return {
      valid: false,
      tipo: clean.startsWith('E32') ? 'E32' : 'B02',
      severity: 'warning',
      message: 'Atención DGII: E32/B02 corresponde a Consumo (usado en servicios). Para exportación de bienes en DUA use e-CF 46 o B16.',
    };
  }
  return {
    valid: false,
    tipo: 'DESCONOCIDO',
    severity: 'error',
    message: 'Formato inválido. Use E46 + 10 dígitos (ej. E460000000189) o B16 + 8 dígitos (ej. B1600000189).',
  };
}

export function recalculateDuaTotals(dua: DeclaracionDUA): DeclaracionDUA {
  const valorFobTotal = Number(
    dua.detalles.reduce((acc, item) => acc + item.cantidad * item.fobUnitario, 0).toFixed(4)
  );
  const pesoNetoKg = Number(
    dua.detalles.reduce((acc, item) => acc + Number(item.pesoKg || 0), 0).toFixed(4)
  );
  const flete = Number(dua.flete || 0);
  const seguro = Number(dua.seguro || 0);
  const otroGasto = Number(dua.otroGasto || 0);
  const tasa = Number(dua.tasaCambio || 60.2);
  const valorCifTotalUsd = Number((valorFobTotal + flete + seguro + otroGasto).toFixed(4));
  const valorCifTotalRd = Number((valorCifTotalUsd * tasa).toFixed(4));

  return {
    ...dua,
    valorFobTotal,
    pesoNetoKg,
    valorCifTotalUsd,
    valorCifTotalRd,
  };
}

export function validateDuaForSubmission(dua: DeclaracionDUA): string[] {
  const errors: string[] = [];
  if (!dua.adminCodigo) errors.push('Administración Aduanera (*) es obligatoria.');
  if (!dua.depositoOrigenCodigo) errors.push('Depósito de Origen (*) es obligatorio.');
  if (!dua.puertoSalidaCodigo) errors.push('Puerto de Salida (*) es obligatorio.');
  if (!dua.paisDestinoCodigo) errors.push('País de Destino (*) es obligatorio.');
  if (!dua.empresaTransportistaCodigo) errors.push('Empresa Transportista (*) es obligatoria.');
  if (!dua.exportadorNombre || !dua.exportadorDocNumero) {
    errors.push('Datos del Exportador (Nombre y RNC/CED *) son obligatorios.');
  }
  if (!dua.compradorNombre) errors.push('Nombre del Comprador (*) es obligatorio.');
  if (!dua.regimenCodigo) errors.push('Régimen Aduanero (*) es obligatorio.');
  if (dua.detalles.length === 0) {
    errors.push('Debe agregar al menos una partida arancelaria en Detalle de Mercancía.');
  }
  if (!dua.aGranel && dua.contenedores.length === 0) {
    errors.push('Debe agregar al menos un Contenedor o marcar "Carga a Granel".');
  }
  if (dua.documentos.length === 0) {
    errors.push('Debe registrar al menos un documento soporte (ej. Factura Comercial / e-CF 46).');
  }
  if (Number(dua.pesoBrutoKg || 0) <= 0) {
    errors.push('Peso Bruto (KG) (*) debe ser mayor que 0.');
  } else if (Number(dua.pesoBrutoKg) < Number(dua.pesoNetoKg)) {
    errors.push(`Peso Bruto (${dua.pesoBrutoKg} kg) no puede ser menor que Peso Neto (${dua.pesoNetoKg} kg).`);
  }
  return errors;
}

function escapeXml(str: string | number | boolean | undefined): string {
  const val = String(str ?? '');
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildMetaAlumnoXml(sessionUser?: SessionUser | null): string {
  if (!sessionUser) return '';
  return `  <MetaAlumno>
    <NombreAlumno>${escapeXml(sessionUser.nombre)}</NombreAlumno>
    <CedulaAlumno>${escapeXml(sessionUser.cedula)}</CedulaAlumno>
    <PerfilAlumno>${escapeXml(sessionUser.perfil)}</PerfilAlumno>
    <EmpresaAlumno>${escapeXml(sessionUser.nombreEmpresa)}</EmpresaAlumno>
    <RncAlumno>${escapeXml(sessionUser.rncEmpresa)}</RncAlumno>
    <FechaExportacion>${escapeXml(new Date().toISOString())}</FechaExportacion>
  </MetaAlumno>`;
}

function buildCustomDatabaseXml(customDb?: CustomDatabaseStore): string {
  if (!customDb) return '';
  const rncsXml = customDb.rncsEmpresas
    .map(
      (r) => `      <RegistroRNC>
        <Codigo>${escapeXml(r.codigo)}</Codigo>
        <Tipo>${escapeXml(r.tipo)}</Tipo>
        <DocumentoTipo>${escapeXml(r.documentoTipo)}</DocumentoTipo>
        <DocumentoNumero>${escapeXml(r.documentoNumero)}</DocumentoNumero>
        <Nombre>${escapeXml(r.nombre)}</Nombre>
        <Certificaciones>${escapeXml(r.certificaciones)}</Certificaciones>
        <Direccion>${escapeXml(r.direccion)}</Direccion>
        <Ciudad>${escapeXml(r.ciudad)}</Ciudad>
        <Zona>${escapeXml(r.zona)}</Zona>
        <Telefono>${escapeXml(r.telefono)}</Telefono>
        <Email>${escapeXml(r.email)}</Email>
        <PaisCodigo>${escapeXml(r.paisCodigo)}</PaisCodigo>
        <PaisNombre>${escapeXml(r.paisNombre)}</PaisNombre>
      </RegistroRNC>`
    )
    .join('\n');

  const adminsXml = customDb.administraciones
    .map(
      (a) => `      <Administracion>
        <Codigo>${escapeXml(a.codigo)}</Codigo>
        <Nombre>${escapeXml(a.nombre)}</Nombre>
        <Localizacion>${escapeXml(a.localizacion)}</Localizacion>
        <Tipo>${escapeXml(a.tipo)}</Tipo>
        <PuertoDefault>${escapeXml(a.puertoDefault)}</PuertoDefault>
      </Administracion>`
    )
    .join('\n');

  const puertosXml = customDb.puertos
    .map(
      (p) => `      <Puerto>
        <TipoPuertoUso>${escapeXml(p.tipoPuertoUso)}</TipoPuertoUso>
        <CodigoPuerto>${escapeXml(p.codigoPuerto)}</CodigoPuerto>
        <NombrePuerto>${escapeXml(p.nombrePuerto)}</NombrePuerto>
        <CodigoInternacional>${escapeXml(p.codigoInternacional)}</CodigoInternacional>
        <NombreInternacional>${escapeXml(p.nombreInternacional)}</NombreInternacional>
        <PaisCodigo>${escapeXml(p.paisCodigo)}</PaisCodigo>
        <PaisNombre>${escapeXml(p.paisNombre)}</PaisNombre>
      </Puerto>`
    )
    .join('\n');

  const almacenesXml = customDb.almacenes
    .map(
      (a) => `      <Almacen>
        <Codigo>${escapeXml(a.codigo)}</Codigo>
        <Nombre>${escapeXml(a.nombre)}</Nombre>
        <AdminCodigo>${escapeXml(a.adminCodigo)}</AdminCodigo>
        <Tipo>${escapeXml(a.tipo)}</Tipo>
      </Almacen>`
    )
    .join('\n');

  const paisesXml = customDb.paises
    .map(
      (p) => `      <Pais>
        <Codigo>${escapeXml(p.codigo)}</Codigo>
        <Nombre>${escapeXml(p.nombre)}</Nombre>
        <Iso2>${escapeXml(p.iso2)}</Iso2>
      </Pais>`
    )
    .join('\n');

  const transportistasXml = customDb.transportistas
    .map(
      (t) => `      <Transportista>
        <Codigo>${escapeXml(t.codigo)}</Codigo>
        <Tipo>${escapeXml(t.tipo)}</Tipo>
        <DocumentoTipo>${escapeXml(t.documentoTipo)}</DocumentoTipo>
        <DocumentoNumero>${escapeXml(t.documentoNumero)}</DocumentoNumero>
        <Nombre>${escapeXml(t.nombre)}</Nombre>
        <NacionalidadCodigo>${escapeXml(t.nacionalidadCodigo)}</NacionalidadCodigo>
        <NacionalidadNombre>${escapeXml(t.nacionalidadNombre)}</NacionalidadNombre>
        <MedioDefault>${escapeXml(t.medioDefault)}</MedioDefault>
      </Transportista>`
    )
    .join('\n');

  const compradoresXml = customDb.compradores
    .map(
      (c) => `      <CompradorCatalogo>
        <Codigo>${escapeXml(c.codigo)}</Codigo>
        <Tipo>${escapeXml(c.tipo)}</Tipo>
        <DocumentoTipo>${escapeXml(c.documentoTipo)}</DocumentoTipo>
        <DocumentoNumero>${escapeXml(c.documentoNumero)}</DocumentoNumero>
        <Nombre>${escapeXml(c.nombre)}</Nombre>
        <NacionalidadCodigo>${escapeXml(c.nacionalidadCodigo)}</NacionalidadCodigo>
        <NacionalidadNombre>${escapeXml(c.nacionalidadNombre)}</NacionalidadNombre>
        <Direccion>${escapeXml(c.direccion)}</Direccion>
        <Email>${escapeXml(c.email)}</Email>
      </CompradorCatalogo>`
    )
    .join('\n');

  const proveedoresXml = customDb.proveedores
    .map(
      (p) => `      <ProveedorCatalogo>
        <Codigo>${escapeXml(p.codigo)}</Codigo>
        <Nombre>${escapeXml(p.nombre)}</Nombre>
        <PaisCodigo>${escapeXml(p.paisCodigo)}</PaisCodigo>
        <PaisNombre>${escapeXml(p.paisNombre)}</PaisNombre>
        <TaxId>${escapeXml(p.taxId)}</TaxId>
        <Direccion>${escapeXml(p.direccion)}</Direccion>
        <Email>${escapeXml(p.email)}</Email>
      </ProveedorCatalogo>`
    )
    .join('\n');

  const regimenesXml = customDb.regimenes
    .map(
      (r) => `      <Regimen>
        <Codigo>${escapeXml(r.codigo)}</Codigo>
        <Nombre>${escapeXml(r.nombre)}</Nombre>
        <Descripcion>${escapeXml(r.descripcion)}</Descripcion>
      </Regimen>`
    )
    .join('\n');

  const acuerdosXml = customDb.acuerdos
    .map(
      (a) => `      <Acuerdo>
        <Codigo>${escapeXml(a.codigo)}</Codigo>
        <Nombre>${escapeXml(a.nombre)}</Nombre>
        <Descripcion>${escapeXml(a.descripcion)}</Descripcion>
      </Acuerdo>`
    )
    .join('\n');

  const codigosSaXml = customDb.codigosSa
    .map(
      (s) => `      <CodigoSACatalogo>
        <Codigo>${escapeXml(s.codigo)}</Codigo>
        <Categoria>${escapeXml(s.categoria)}</Categoria>
        <SubCategoria>${escapeXml(s.subCategoria)}</SubCategoria>
        <UnidadDefault>${escapeXml(s.unidadDefault)}</UnidadDefault>
      </CodigoSACatalogo>`
    )
    .join('\n');

  const productosXml = customDb.productos
    .map(
      (p) => `      <ProductoCatalogo>
        <CodigoProducto>${escapeXml(p.codigoProducto)}</CodigoProducto>
        <CodigoSA>${escapeXml(p.codigoSA)}</CodigoSA>
        <NombreProducto>${escapeXml(p.nombreProducto)}</NombreProducto>
        <Marca>${escapeXml(p.marca)}</Marca>
        <Modelo>${escapeXml(p.modelo)}</Modelo>
        <OrigenCodigo>${escapeXml(p.origenCodigo)}</OrigenCodigo>
        <OrigenNombre>${escapeXml(p.origenNombre)}</OrigenNombre>
        <Unidad>${escapeXml(p.unidad)}</Unidad>
        <Organica>${escapeXml(p.organica)}</Organica>
        <Especificacion>${escapeXml(p.especificacion)}</Especificacion>
      </ProductoCatalogo>`
    )
    .join('\n');

  const certsXml = customDb.certificados
    .map(
      (c) => `      <CertificadoCatalogo>
        <Secuencia>${escapeXml(c.secuencia)}</Secuencia>
        <NoCertificado>${escapeXml(c.noCertificado)}</NoCertificado>
        <CodigoSA>${escapeXml(c.codigoSA)}</CodigoSA>
        <Tratamiento>${escapeXml(c.tratamiento)}</Tratamiento>
        <AcuerdoCodigo>${escapeXml(c.acuerdoCodigo)}</AcuerdoCodigo>
        <AcuerdoNombre>${escapeXml(c.acuerdoNombre)}</AcuerdoNombre>
        <PaisCodigo>${escapeXml(c.paisCodigo)}</PaisCodigo>
        <PaisNombre>${escapeXml(c.paisNombre)}</PaisNombre>
        <FechaEmision>${escapeXml(c.fechaEmision)}</FechaEmision>
      </CertificadoCatalogo>`
    )
    .join('\n');

  return `  <BaseDeDatosPersonalizada>
    <RNCEmpresas>
${rncsXml}
    </RNCEmpresas>
    <Administraciones>
${adminsXml}
    </Administraciones>
    <Puertos>
${puertosXml}
    </Puertos>
    <Almacenes>
${almacenesXml}
    </Almacenes>
    <Paises>
${paisesXml}
    </Paises>
    <Transportistas>
${transportistasXml}
    </Transportistas>
    <Compradores>
${compradoresXml}
    </Compradores>
    <Proveedores>
${proveedoresXml}
    </Proveedores>
    <Regimenes>
${regimenesXml}
    </Regimenes>
    <Acuerdos>
${acuerdosXml}
    </Acuerdos>
    <CodigosSA>
${codigosSaXml}
    </CodigosSA>
    <Productos>
${productosXml}
    </Productos>
    <Certificados>
${certsXml}
    </Certificados>
  </BaseDeDatosPersonalizada>`;
}

function buildDuaInnerXml(dua: DeclaracionDUA): string {
  const itemsXml = dua.detalles
    .map(
      (item) => `    <Item>
      <TemporalProducto>${escapeXml(item.temporalProducto)}</TemporalProducto>
      <CodigoSA>${escapeXml(item.codigoSA)}</CodigoSA>
      <SaCategoria>${escapeXml(item.saCategoria)}</SaCategoria>
      <CodigoProducto>${escapeXml(item.codigoProducto)}</CodigoProducto>
      <ProductoNombre>${escapeXml(item.productoNombre)}</ProductoNombre>
      <Marca>${escapeXml(item.marca)}</Marca>
      <Modelo>${escapeXml(item.modelo)}</Modelo>
      <Estado>${escapeXml(item.estado)}</Estado>
      <Anio>${escapeXml(item.anio)}</Anio>
      <Especificacion>${escapeXml(item.especificacion)}</Especificacion>
      <Unidad>${escapeXml(item.unidad)}</Unidad>
      <Cantidad>${escapeXml(item.cantidad)}</Cantidad>
      <FobUnitario>${escapeXml(item.fobUnitario)}</FobUnitario>
      <PesoKg>${escapeXml(item.pesoKg)}</PesoKg>
      <CertificadoOrigen>${escapeXml(item.certificadoOrigen)}</CertificadoOrigen>
      <CertificadoSecuencia>${escapeXml(item.certificadoSecuencia)}</CertificadoSecuencia>
      <Organica>${escapeXml(item.organica)}</Organica>
      <GradoAlcohol>${escapeXml(item.gradoAlcohol)}</GradoAlcohol>
      <NoSerie>${escapeXml(item.noSerie)}</NoSerie>
      <PrecioPorMenor>${escapeXml(item.precioPorMenor)}</PrecioPorMenor>
      <PaisOrigenCodigo>${escapeXml(item.paisOrigenCodigo)}</PaisOrigenCodigo>
      <PaisOrigenNombre>${escapeXml(item.paisOrigenNombre)}</PaisOrigenNombre>
      <TipoVehiculo>${escapeXml(item.tipoVehiculo)}</TipoVehiculo>
      <ChasisVehiculo>${escapeXml(item.chasisVehiculo)}</ChasisVehiculo>
      <ColorVehiculo>${escapeXml(item.colorVehiculo)}</ColorVehiculo>
      <MotorVehiculo>${escapeXml(item.motorVehiculo)}</MotorVehiculo>
      <VehiculoCC>${escapeXml(item.vehiculoCC)}</VehiculoCC>
      <Descripcion>${escapeXml(item.descripcion)}</Descripcion>
      <DescripcionMercancia>${escapeXml(item.descripcionMercancia)}</DescripcionMercancia>
    </Item>`
    )
    .join('\n');

  const contXml = dua.contenedores
    .map(
      (c) => `    <Contenedor>
      <Tipo>${escapeXml(c.tipoContenedor)}</Tipo>
      <Numero>${escapeXml(c.numeroContenedor)}</Numero>
      <Sello>${escapeXml(c.sello)}</Sello>
      <NoPlaca>${escapeXml(c.noPlaca)}</NoPlaca>
    </Contenedor>`
    )
    .join('\n');

  const docsXml = dua.documentos
    .map(
      (d) => `    <Documento>
      <Tipo>${escapeXml(d.tipoDocumento)}</Tipo>
      <OtrosTipoDocumento>${escapeXml(d.otrosTipoDocumento)}</OtrosTipoDocumento>
      <NoReferencia>${escapeXml(d.noReferencia)}</NoReferencia>
      <EmitidoPor>${escapeXml(d.emitidoPor)}</EmitidoPor>
      <Email>${escapeXml(d.email)}</Email>
      <Telefono>${escapeXml(d.telefono)}</Telefono>
      <ArchivoNombre>${escapeXml(d.archivoNombre)}</ArchivoNombre>
      <ArchivoTamano>${escapeXml(d.archivoTamano)}</ArchivoTamano>
      <NcfTipo>${escapeXml(d.ncfTipo)}</NcfTipo>
      <MontoFacturaRD>${escapeXml(d.montoFacturaRD)}</MontoFacturaRD>
    </Documento>`
    )
    .join('\n');

  return `  <Cabecera>
    <Id>${escapeXml(dua.id)}</Id>
    <FechaDeclaracion>${escapeXml(dua.fechaDeclaracion)}</FechaDeclaracion>
    <TipoDespacho>${escapeXml(dua.tipoDespacho)}</TipoDespacho>
    <AdministracionCodigo>${escapeXml(dua.adminCodigo)}</AdministracionCodigo>
    <AdministracionNombre>${escapeXml(dua.adminNombre)}</AdministracionNombre>
    <NoDeclaracion>${escapeXml(dua.noDeclaracion)}</NoDeclaracion>
    <GenerarAuto>${escapeXml(dua.generarAuto)}</GenerarAuto>
    <DocEmbarque>${escapeXml(dua.docEmbarque)}</DocEmbarque>
    <DepositoOrigenCodigo>${escapeXml(dua.depositoOrigenCodigo)}</DepositoOrigenCodigo>
    <DepositoOrigenNombre>${escapeXml(dua.depositoOrigenNombre)}</DepositoOrigenNombre>
    <PuertoSalidaCodigo>${escapeXml(dua.puertoSalidaCodigo)}</PuertoSalidaCodigo>
    <PuertoSalidaNombre>${escapeXml(dua.puertoSalidaNombre)}</PuertoSalidaNombre>
    <PaisDestinoCodigo>${escapeXml(dua.paisDestinoCodigo)}</PaisDestinoCodigo>
    <PaisDestinoNombre>${escapeXml(dua.paisDestinoNombre)}</PaisDestinoNombre>
    <EmpresaTransportistaCodigo>${escapeXml(dua.empresaTransportistaCodigo)}</EmpresaTransportistaCodigo>
    <EmpresaTransportistaNombre>${escapeXml(dua.empresaTransportistaNombre)}</EmpresaTransportistaNombre>
    <NoViajeVuelo>${escapeXml(dua.noViajeVuelo)}</NoViajeVuelo>
    <NacionalidadTransportistaCodigo>${escapeXml(dua.nacionalidadTransportistaCodigo)}</NacionalidadTransportistaCodigo>
    <NacionalidadTransportistaNombre>${escapeXml(dua.nacionalidadTransportistaNombre)}</NacionalidadTransportistaNombre>
    <MedioTransporte>${escapeXml(dua.medioTransporte)}</MedioTransporte>
    <FechaLlegada>${escapeXml(dua.fechaLlegada)}</FechaLlegada>
  </Cabecera>
  <Exportador>
    <Nombre>${escapeXml(dua.exportadorNombre)}</Nombre>
    <DocumentoTipo>${escapeXml(dua.exportadorDocTipo)}</DocumentoTipo>
    <DocumentoNumero>${escapeXml(dua.exportadorDocNumero)}</DocumentoNumero>
    <Direccion>${escapeXml(dua.exportadorDireccion)}</Direccion>
    <Telefono>${escapeXml(dua.exportadorTelefono)}</Telefono>
    <Fax>${escapeXml(dua.exportadorFax)}</Fax>
    <Email>${escapeXml(dua.exportadorEmail)}</Email>
  </Exportador>
  <AgenteAduanas>
    <Empresa>${escapeXml(dua.agenteEmpresa)}</Empresa>
    <Nombre>${escapeXml(dua.agenteNombre)}</Nombre>
    <Licencia>${escapeXml(dua.agenteLicencia)}</Licencia>
    <DocumentoTipo>${escapeXml(dua.agenteDocTipo)}</DocumentoTipo>
    <DocumentoNumero>${escapeXml(dua.agenteDocNumero)}</DocumentoNumero>
  </AgenteAduanas>
  <Comprador>
    <Nombre>${escapeXml(dua.compradorNombre)}</Nombre>
    <NacionalidadCodigo>${escapeXml(dua.compradorNacionalidadCodigo)}</NacionalidadCodigo>
    <NacionalidadNombre>${escapeXml(dua.compradorNacionalidadNombre)}</NacionalidadNombre>
    <DocumentoTipo>${escapeXml(dua.compradorDocTipo)}</DocumentoTipo>
    <DocumentoNumero>${escapeXml(dua.compradorDocNumero)}</DocumentoNumero>
  </Comprador>
  <RegimenYAcuerdo>
    <RegimenCodigo>${escapeXml(dua.regimenCodigo)}</RegimenCodigo>
    <RegimenNombre>${escapeXml(dua.regimenNombre)}</RegimenNombre>
    <AcuerdoCodigo>${escapeXml(dua.acuerdoCodigo)}</AcuerdoCodigo>
    <AcuerdoNombre>${escapeXml(dua.acuerdoNombre)}</AcuerdoNombre>
  </RegimenYAcuerdo>
  <Detalles>
${itemsXml}
  </Detalles>
  <Contenedores>
    <AGranel>${escapeXml(dua.aGranel)}</AGranel>
${contXml}
  </Contenedores>
  <Documentos>
${docsXml}
  </Documentos>
  <ValoresYPeso>
    <TasaCambio>${escapeXml(dua.tasaCambio)}</TasaCambio>
    <ValorFobTotal>${escapeXml(dua.valorFobTotal)}</ValorFobTotal>
    <Flete>${escapeXml(dua.flete)}</Flete>
    <Seguro>${escapeXml(dua.seguro)}</Seguro>
    <OtroGasto>${escapeXml(dua.otroGasto)}</OtroGasto>
    <ValorCifTotalUsd>${escapeXml(dua.valorCifTotalUsd)}</ValorCifTotalUsd>
    <ValorCifTotalRd>${escapeXml(dua.valorCifTotalRd)}</ValorCifTotalRd>
    <PesoBrutoKg>${escapeXml(dua.pesoBrutoKg)}</PesoBrutoKg>
    <PesoNetoKg>${escapeXml(dua.pesoNetoKg)}</PesoNetoKg>
    <Observacion>${escapeXml(dua.observacion)}</Observacion>
  </ValoresYPeso>
  <EstadoOperacion>
    <Estado>${escapeXml(dua.estado)}</Estado>
    <Selectividad>${escapeXml(dua.selectividad)}</Selectividad>
    <NoSolicitudEntradaCarga>${escapeXml(dua.noSolicitudEntradaCarga)}</NoSolicitudEntradaCarga>
    <TasaDuaMonto>${escapeXml(dua.tasaDuaMonto)}</TasaDuaMonto>
    <TasaPagada>${escapeXml(dua.tasaPagada)}</TasaPagada>
    <MetodoPago>${escapeXml(dua.metodoPago)}</MetodoPago>
    <ReferenciaPago>${escapeXml(dua.referenciaPago)}</ReferenciaPago>
    <FechaPresentacion>${escapeXml(dua.fechaPresentacion)}</FechaPresentacion>
    <FechaInspeccion>${escapeXml(dua.fechaInspeccion)}</FechaInspeccion>
  </EstadoOperacion>`;
}

function buildImportacionInnerXml(imp: DeclaracionImportacion): string {
  const itemsXml = imp.items
    .map(
      (it) => `    <ItemImportacion>
      <CodigoSA>${escapeXml(it.codigoSA)}</CodigoSA>
      <Descripcion>${escapeXml(it.descripcion)}</Descripcion>
      <PaisOrigenCodigo>${escapeXml(it.paisOrigenCodigo)}</PaisOrigenCodigo>
      <PaisOrigenNombre>${escapeXml(it.paisOrigenNombre)}</PaisOrigenNombre>
      <Unidad>${escapeXml(it.unidad)}</Unidad>
      <Cantidad>${escapeXml(it.cantidad)}</Cantidad>
      <FobTotalUsd>${escapeXml(it.fobTotalUsd)}</FobTotalUsd>
      <PesoKg>${escapeXml(it.pesoKg)}</PesoKg>
      <TasaArancelPct>${escapeXml(it.tasaArancelPct)}</TasaArancelPct>
      <TasaIscPct>${escapeXml(it.tasaIscPct)}</TasaIscPct>
      <AplicaPreferencia>${escapeXml(it.aplicaPreferencia)}</AplicaPreferencia>
    </ItemImportacion>`
    )
    .join('\n');

  return `  <CabeceraImportacion>
    <Id>${escapeXml(imp.id)}</Id>
    <FechaDeclaracion>${escapeXml(imp.fechaDeclaracion)}</FechaDeclaracion>
    <NoDeclaracion>${escapeXml(imp.noDeclaracion)}</NoDeclaracion>
    <AdminCodigo>${escapeXml(imp.adminCodigo)}</AdminCodigo>
    <AdminNombre>${escapeXml(imp.adminNombre)}</AdminNombre>
    <RegimenCodigo>${escapeXml(imp.regimenCodigo)}</RegimenCodigo>
    <RegimenNombre>${escapeXml(imp.regimenNombre)}</RegimenNombre>
    <AcuerdoCodigo>${escapeXml(imp.acuerdoCodigo)}</AcuerdoCodigo>
    <AcuerdoNombre>${escapeXml(imp.acuerdoNombre)}</AcuerdoNombre>
    <DocEmbarque>${escapeXml(imp.docEmbarque)}</DocEmbarque>
    <NoManifiesto>${escapeXml(imp.noManifiesto)}</NoManifiesto>
    <PuertoEmbarque>${escapeXml(imp.puertoEmbarque)}</PuertoEmbarque>
    <PuertoLlegadaCodigo>${escapeXml(imp.puertoLlegadaCodigo)}</PuertoLlegadaCodigo>
    <PuertoLlegadaNombre>${escapeXml(imp.puertoLlegadaNombre)}</PuertoLlegadaNombre>
    <AlmacenCodigo>${escapeXml(imp.almacenCodigo)}</AlmacenCodigo>
    <AlmacenNombre>${escapeXml(imp.almacenNombre)}</AlmacenNombre>
    <MedioTransporte>${escapeXml(imp.medioTransporte)}</MedioTransporte>
    <NoContenedor>${escapeXml(imp.noContenedor)}</NoContenedor>
    <NoChasis>${escapeXml(imp.noChasis)}</NoChasis>
  </CabeceraImportacion>
  <Importador>
    <Nombre>${escapeXml(imp.importadorNombre)}</Nombre>
    <DocumentoTipo>${escapeXml(imp.importadorDocTipo)}</DocumentoTipo>
    <DocumentoNumero>${escapeXml(imp.importadorDocNumero)}</DocumentoNumero>
    <Direccion>${escapeXml(imp.importadorDireccion)}</Direccion>
    <Email>${escapeXml(imp.importadorEmail)}</Email>
    <AgenteNombre>${escapeXml(imp.agenteNombre)}</AgenteNombre>
    <AgenteLicencia>${escapeXml(imp.agenteLicencia)}</AgenteLicencia>
  </Importador>
  <ProveedorExtranjero>
    <Nombre>${escapeXml(imp.proveedorNombre)}</Nombre>
    <PaisCodigo>${escapeXml(imp.proveedorPaisCodigo)}</PaisCodigo>
    <PaisNombre>${escapeXml(imp.proveedorPaisNombre)}</PaisNombre>
    <TaxId>${escapeXml(imp.proveedorTaxId)}</TaxId>
  </ProveedorExtranjero>
  <ItemsImportacion>
${itemsXml}
  </ItemsImportacion>
  <LiquidacionImportacion>
    <TasaCambio>${escapeXml(imp.tasaCambio)}</TasaCambio>
    <FleteUsd>${escapeXml(imp.fleteUsd)}</FleteUsd>
    <SeguroUsd>${escapeXml(imp.seguroUsd)}</SeguroUsd>
    <OtrosGastosUsd>${escapeXml(imp.otrosGastosUsd)}</OtrosGastosUsd>
    <TasaServicioRd>${escapeXml(imp.tasaServicioRd)}</TasaServicioRd>
    <NcfImportacion606>${escapeXml(imp.ncfImportacion606)}</NcfImportacion606>
    <Observacion>${escapeXml(imp.observacion)}</Observacion>
    <Estado>${escapeXml(imp.estado)}</Estado>
    <Selectividad>${escapeXml(imp.selectividad)}</Selectividad>
    <LiquidacionPagada>${escapeXml(imp.liquidacionPagada)}</LiquidacionPagada>
    <MetodoPago>${escapeXml(imp.metodoPago)}</MetodoPago>
    <ReferenciaPago>${escapeXml(imp.referenciaPago)}</ReferenciaPago>
  </LiquidacionImportacion>`;
}

export function generateDuaXml(
  dua: DeclaracionDUA,
  options?: { sessionUser?: SessionUser | null; customDb?: CustomDatabaseStore }
): string {
  const metaXml = buildMetaAlumnoXml(options?.sessionUser);
  const dbXml = buildCustomDatabaseXml(options?.customDb);
  return `<?xml version="1.0" encoding="UTF-8"?>
<DUAExportacion xmlns="http://aduanas.gob.do/siga/ec01">
${metaXml ? `${metaXml}\n` : ''}${buildDuaInnerXml(dua)}${dbXml ? `\n${dbXml}` : ''}
</DUAExportacion>`;
}

export function generateImportacionXml(
  imp: DeclaracionImportacion,
  options?: { sessionUser?: SessionUser | null; customDb?: CustomDatabaseStore }
): string {
  const metaXml = buildMetaAlumnoXml(options?.sessionUser);
  const dbXml = buildCustomDatabaseXml(options?.customDb);
  return `<?xml version="1.0" encoding="UTF-8"?>
<DUAImportacion xmlns="http://aduanas.gob.do/siga/ic01">
${metaXml ? `${metaXml}\n` : ''}${buildImportacionInnerXml(imp)}${dbXml ? `\n${dbXml}` : ''}
</DUAImportacion>`;
}

export function generateFullWorkspaceXml(payload: {
  sessionUser: SessionUser;
  customDb: CustomDatabaseStore;
  duas: DeclaracionDUA[];
  importaciones: DeclaracionImportacion[];
  correcciones: SolicitudCorreccion[];
  cargaEntrada?: CargaEntradaRegistro[];
}): string {
  const duasXml = payload.duas
    .map((d) => `  <DUAExportacion>\n${buildDuaInnerXml(d)}\n  </DUAExportacion>`)
    .join('\n');

  const impsXml = payload.importaciones
    .map((i) => `  <DUAImportacion>\n${buildImportacionInnerXml(i)}\n  </DUAImportacion>`)
    .join('\n');

  const corrXml = payload.correcciones
    .map(
      (c) => `  <SolicitudCorreccion>
    <NoSolicitudCorreccion>${escapeXml(c.noSolicitudCorreccion)}</NoSolicitudCorreccion>
    <FechaCorreccion>${escapeXml(c.fechaCorreccion)}</FechaCorreccion>
    <FechaVencimiento>${escapeXml(c.fechaVencimiento)}</FechaVencimiento>
    <FechaTermino>${escapeXml(c.fechaTermino)}</FechaTermino>
    <TipoSolicitud>${escapeXml(c.tipoSolicitud)}</TipoSolicitud>
    <NoFormularioReferencia>${escapeXml(c.noFormularioReferencia)}</NoFormularioReferencia>
    <TipoFormularioReferencia>${escapeXml(c.tipoFormularioReferencia)}</TipoFormularioReferencia>
    <AdminCodigo>${escapeXml(c.adminCodigo)}</AdminCodigo>
    <AdminNombre>${escapeXml(c.adminNombre)}</AdminNombre>
    <DepositoDestinoCodigo>${escapeXml(c.depositoDestinoCodigo)}</DepositoDestinoCodigo>
    <DepositoDestinoNombre>${escapeXml(c.depositoDestinoNombre)}</DepositoDestinoNombre>
    <DetalleCorreccion>${escapeXml(c.detalleCorreccion)}</DetalleCorreccion>
    <Estado>${escapeXml(c.estado)}</Estado>
  </SolicitudCorreccion>`
    )
    .join('\n');

  const cargaXml = (payload.cargaEntrada || [])
    .map(
      (cg) => `  <CargaEntrada>
    <NoSolicitud>${escapeXml(cg.noSolicitud)}</NoSolicitud>
    <FechaTentativaEntrada>${escapeXml(cg.fechaTentativaEntrada)}</FechaTentativaEntrada>
    <NoDeclaracion>${escapeXml(cg.noDeclaracion)}</NoDeclaracion>
    <AduanaSalidaCodigo>${escapeXml(cg.aduanaSalidaCodigo)}</AduanaSalidaCodigo>
    <AduanaSalidaNombre>${escapeXml(cg.aduanaSalidaNombre)}</AduanaSalidaNombre>
    <EmpresaTransportista>${escapeXml(cg.empresaTransportista)}</EmpresaTransportista>
    <NoViaje>${escapeXml(cg.noViaje)}</NoViaje>
    <TipoCarga>${escapeXml(cg.tipoCarga)}</TipoCarga>
    <NoContenedor>${escapeXml(cg.noContenedor)}</NoContenedor>
    <NoPlaca>${escapeXml(cg.noPlaca)}</NoPlaca>
    <NoSello>${escapeXml(cg.noSello)}</NoSello>
    <CantidadBultos>${escapeXml(cg.cantidadBultos)}</CantidadBultos>
    <EstadoSolicitud>${escapeXml(cg.estadoSolicitud)}</EstadoSolicitud>
  </CargaEntrada>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<SIGAPaqueteCompleto xmlns="http://aduanas.gob.do/siga/paquete">
${buildMetaAlumnoXml(payload.sessionUser)}
${buildCustomDatabaseXml(payload.customDb)}
  <DeclaracionesExportacion>
${duasXml}
  </DeclaracionesExportacion>
  <DeclaracionesImportacion>
${impsXml}
  </DeclaracionesImportacion>
  <SolicitudesCorreccion>
${corrXml}
  </SolicitudesCorreccion>
  <EntradasCarga>
${cargaXml}
  </EntradasCarga>
</SIGAPaqueteCompleto>`;
}

function hasTag(parent: Element | Document | null, tagName: string): boolean {
  if (!parent) return false;
  return parent.getElementsByTagName(tagName).length > 0;
}

function getTagText(parent: Element | Document | null, tagName: string): string {
  if (!parent) return '';
  const el = parent.getElementsByTagName(tagName)[0];
  return el?.textContent?.trim() ?? '';
}

function getTagOrFallback(parent: Element | Document | null, tagName: string, fallback: string): string {
  return hasTag(parent, tagName) ? getTagText(parent, tagName) : fallback;
}

function getNumTagOrFallback(parent: Element | Document | null, tagName: string, fallback: number): number {
  if (!hasTag(parent, tagName)) return fallback;
  const raw = getTagText(parent, tagName);
  if (raw === '') return fallback;
  const num = Number(raw);
  return Number.isFinite(num) ? num : fallback;
}

function parseCustomDatabaseElement(root: Element | Document): CustomDatabaseStore {
  const dbEl = root.getElementsByTagName('BaseDeDatosPersonalizada')[0];
  if (!dbEl) return { ...EMPTY_CUSTOM_DATABASE };

  const rncsEmpresas: ExportadorInfo[] = Array.from(dbEl.getElementsByTagName('RegistroRNC')).map((el, i) => ({
    codigo: getTagText(el, 'Codigo') || `EXP-XML-${i + 1}`,
    tipo: getTagText(el, 'Tipo') || 'EXPORTADOR / IMPORTADOR',
    documentoTipo: (getTagText(el, 'DocumentoTipo') as 'RNC' | 'CED') || 'RNC',
    documentoNumero: getTagText(el, 'DocumentoNumero'),
    nombre: getTagText(el, 'Nombre'),
    certificaciones: getTagText(el, 'Certificaciones') || 'Registrado',
    direccion: getTagText(el, 'Direccion') || 'República Dominicana',
    ciudad: getTagText(el, 'Ciudad') || 'SANTO DOMINGO',
    zona: getTagText(el, 'Zona') || 'N/A',
    telefono: getTagText(el, 'Telefono'),
    fax: '',
    email: getTagText(el, 'Email'),
    paisCodigo: getTagText(el, 'PaisCodigo') || '214',
    paisNombre: getTagText(el, 'PaisNombre') || 'REPÚBLICA DOMINICANA',
  }));

  const administraciones: AdministracionAduana[] = Array.from(dbEl.getElementsByTagName('Administracion')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    nombre: getTagText(el, 'Nombre'),
    localizacion: getTagText(el, 'Localizacion') || 'República Dominicana',
    tipo: (getTagText(el, 'Tipo') as AdministracionAduana['tipo']) || 'Marítima',
    puertoDefault: getTagText(el, 'PuertoDefault') || 'DOHAI',
  }));

  const puertos: PuertoInfo[] = Array.from(dbEl.getElementsByTagName('Puerto')).map((el) => ({
    tipoPuertoUso: (getTagText(el, 'TipoPuertoUso') as PuertoInfo['tipoPuertoUso']) || 'Terminal Marítimo',
    codigoPuerto: getTagText(el, 'CodigoPuerto'),
    nombrePuerto: getTagText(el, 'NombrePuerto'),
    codigoInternacional: getTagText(el, 'CodigoInternacional'),
    nombreInternacional: getTagText(el, 'NombreInternacional'),
    paisCodigo: getTagText(el, 'PaisCodigo') || '214',
    paisNombre: getTagText(el, 'PaisNombre') || 'REPÚBLICA DOMINICANA',
  }));

  const almacenes: AlmacenInfo[] = Array.from(dbEl.getElementsByTagName('Almacen')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    nombre: getTagText(el, 'Nombre'),
    adminCodigo: getTagText(el, 'AdminCodigo') || '10030',
    tipo: getTagText(el, 'Tipo') || 'Depósito Fiscal',
  }));

  const paises: PaisInfo[] = Array.from(dbEl.getElementsByTagName('Pais')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    nombre: getTagText(el, 'Nombre'),
    iso2: getTagText(el, 'Iso2') || 'DO',
  }));

  const transportistas: EmpresaTransportista[] = Array.from(dbEl.getElementsByTagName('Transportista')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    tipo: getTagText(el, 'Tipo') || 'Naviera',
    documentoTipo: (getTagText(el, 'DocumentoTipo') as 'RNC' | 'TID') || 'RNC',
    documentoNumero: getTagText(el, 'DocumentoNumero'),
    nombre: getTagText(el, 'Nombre'),
    certificaciones: 'Registrada',
    nacionalidadCodigo: getTagText(el, 'NacionalidadCodigo') || '214',
    nacionalidadNombre: getTagText(el, 'NacionalidadNombre') || 'REPÚBLICA DOMINICANA',
    medioDefault: getTagText(el, 'MedioDefault') || '[HR32-1] MARÍTIMAS',
  }));

  const compradores: CompradorInfo[] = Array.from(dbEl.getElementsByTagName('CompradorCatalogo')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    tipo: getTagText(el, 'Tipo') || 'Importador Extranjero',
    documentoTipo: (getTagText(el, 'DocumentoTipo') as 'TID' | 'PASAPORTE' | 'RNC') || 'TID',
    documentoNumero: getTagText(el, 'DocumentoNumero'),
    nombre: getTagText(el, 'Nombre'),
    certificaciones: 'Verificado',
    nacionalidadCodigo: getTagText(el, 'NacionalidadCodigo') || '840',
    nacionalidadNombre: getTagText(el, 'NacionalidadNombre') || 'ESTADOS UNIDOS',
    direccion: getTagText(el, 'Direccion'),
    email: getTagText(el, 'Email'),
  }));

  const proveedores: ProveedorExtranjero[] = Array.from(dbEl.getElementsByTagName('ProveedorCatalogo')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    nombre: getTagText(el, 'Nombre'),
    paisCodigo: getTagText(el, 'PaisCodigo') || '840',
    paisNombre: getTagText(el, 'PaisNombre') || 'ESTADOS UNIDOS',
    taxId: getTagText(el, 'TaxId'),
    direccion: getTagText(el, 'Direccion'),
    email: getTagText(el, 'Email'),
  }));

  const regimenes: RegimenAduanero[] = Array.from(dbEl.getElementsByTagName('Regimen')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    nombre: getTagText(el, 'Nombre'),
    descripcion: getTagText(el, 'Descripcion'),
  }));

  const acuerdos: AcuerdoComercial[] = Array.from(dbEl.getElementsByTagName('Acuerdo')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    nombre: getTagText(el, 'Nombre'),
    descripcion: getTagText(el, 'Descripcion'),
  }));

  const codigosSa: CodigoSA[] = Array.from(dbEl.getElementsByTagName('CodigoSACatalogo')).map((el) => ({
    codigo: getTagText(el, 'Codigo'),
    categoria: getTagText(el, 'Categoria'),
    subCategoria: getTagText(el, 'SubCategoria'),
    unidadDefault: getTagText(el, 'UnidadDefault') || 'Unidades',
  }));

  const productos: ProductoCatalogo[] = Array.from(dbEl.getElementsByTagName('ProductoCatalogo')).map((el) => ({
    codigoProducto: getTagText(el, 'CodigoProducto'),
    codigoSA: getTagText(el, 'CodigoSA'),
    nombreProducto: getTagText(el, 'NombreProducto'),
    marca: getTagText(el, 'Marca') || 'N/A',
    modelo: getTagText(el, 'Modelo') || 'N/A',
    origenCodigo: getTagText(el, 'OrigenCodigo') || '214',
    origenNombre: getTagText(el, 'OrigenNombre') || 'REPÚBLICA DOMINICANA',
    unidad: getTagText(el, 'Unidad') || 'Unidades',
    organica: getTagText(el, 'Organica') === 'true',
    especificacion: getTagText(el, 'Especificacion'),
  }));

  const certificados: CertificadoOrigenCatalogo[] = Array.from(dbEl.getElementsByTagName('CertificadoCatalogo')).map((el) => ({
    secuencia: getTagText(el, 'Secuencia'),
    noCertificado: getTagText(el, 'NoCertificado'),
    codigoSA: getTagText(el, 'CodigoSA'),
    tratamiento: getTagText(el, 'Tratamiento') || 'Preferencial',
    acuerdoCodigo: getTagText(el, 'AcuerdoCodigo') || '1',
    acuerdoNombre: getTagText(el, 'AcuerdoNombre') || 'DR-CAFTA',
    paisCodigo: getTagText(el, 'PaisCodigo') || '840',
    paisNombre: getTagText(el, 'PaisNombre') || 'ESTADOS UNIDOS',
    fechaEmision: getTagText(el, 'FechaEmision') || getTodayDdMmYyyy(),
  }));

  return {
    rncsEmpresas,
    administraciones,
    puertos,
    paises,
    transportistas,
    compradores,
    proveedores,
    almacenes,
    regimenes,
    acuerdos,
    codigosSa,
    productos,
    certificados,
  };
}

function parseDuaElement(doc: Element | Document, baseDua: DeclaracionDUA, indexSuffix = 0): DeclaracionDUA {
  const cab = doc.getElementsByTagName('Cabecera')[0] || doc;
  const exp = doc.getElementsByTagName('Exportador')[0];
  const ag = doc.getElementsByTagName('AgenteAduanas')[0];
  const cmp = doc.getElementsByTagName('Comprador')[0];
  const reg = doc.getElementsByTagName('RegimenYAcuerdo')[0];
  const val = doc.getElementsByTagName('ValoresYPeso')[0];
  const st = doc.getElementsByTagName('EstadoOperacion')[0];

  const itemNodes = Array.from(doc.getElementsByTagName('Item'));
  const detalles: DetalleMercanciaItem[] = itemNodes.map((node, idx) => ({
    id: `xml-det-${Date.now()}-${indexSuffix}-${idx}`,
    sec: idx + 1,
    temporalProducto: getTagText(node, 'TemporalProducto') === 'true',
    codigoSA: getTagText(node, 'CodigoSA') || '6205.20.00',
    saCategoria: getTagText(node, 'SaCategoria') || undefined,
    codigoProducto: getTagText(node, 'CodigoProducto') || `PRT-XML-${idx + 1}`,
    productoNombre: getTagText(node, 'ProductoNombre') || getTagText(node, 'Descripcion') || 'MERCANCÍA IMPORTADA XML',
    marca: getTagText(node, 'Marca') || 'N/A',
    modelo: getTagText(node, 'Modelo') || 'N/A',
    estado: (getTagText(node, 'Estado') as 'NUEVO' | 'USADO' | 'RECONSTRUIDO') || 'NUEVO',
    anio: Number(getTagText(node, 'Anio') || 0),
    especificacion: getTagText(node, 'Especificacion'),
    unidad: getTagText(node, 'Unidad') || 'Unidades',
    cantidad: Number(getTagText(node, 'Cantidad') || 1),
    fobUnitario: Number(getTagText(node, 'FobUnitario') || 0),
    pesoKg: Number(getTagText(node, 'PesoKg') || 0),
    certificadoOrigen: getTagText(node, 'CertificadoOrigen') === 'true',
    certificadoSecuencia: getTagText(node, 'CertificadoSecuencia'),
    organica: getTagText(node, 'Organica') === 'true',
    gradoAlcohol: Number(getTagText(node, 'GradoAlcohol') || 0),
    noSerie: getTagText(node, 'NoSerie'),
    precioPorMenor: Number(getTagText(node, 'PrecioPorMenor') || 0),
    paisOrigenCodigo: getTagText(node, 'PaisOrigenCodigo') || '214',
    paisOrigenNombre: getTagText(node, 'PaisOrigenNombre') || 'REPÚBLICA DOMINICANA',
    tipoVehiculo: getTagText(node, 'TipoVehiculo'),
    chasisVehiculo: getTagText(node, 'ChasisVehiculo'),
    colorVehiculo: getTagText(node, 'ColorVehiculo'),
    motorVehiculo: getTagText(node, 'MotorVehiculo'),
    vehiculoCC: Number(getTagText(node, 'VehiculoCC') || 0),
    descripcion: getTagText(node, 'Descripcion') || getTagText(node, 'ProductoNombre'),
    descripcionMercancia: getTagText(node, 'DescripcionMercancia'),
  }));

  const contNodes = Array.from(doc.getElementsByTagName('Contenedor'));
  const contenedores: ContenedorItem[] = contNodes.map((node, idx) => ({
    id: `xml-cont-${Date.now()}-${indexSuffix}-${idx}`,
    sec: idx + 1,
    tipoContenedor: getTagText(node, 'Tipo') || "FURGON CERRADO DE 20'",
    numeroContenedor: getTagText(node, 'Numero'),
    sello: getTagText(node, 'Sello'),
    noPlaca: getTagText(node, 'NoPlaca'),
  }));

  const docNodes = Array.from(doc.getElementsByTagName('Documento'));
  const documentos: DocumentoAdjuntoItem[] = docNodes.map((node, idx) => ({
    id: `xml-doc-${Date.now()}-${indexSuffix}-${idx}`,
    sec: idx + 1,
    tipoDocumento: getTagText(node, 'Tipo') || 'FACTURA COMERCIAL',
    otrosTipoDocumento: getTagText(node, 'OtrosTipoDocumento'),
    noReferencia: getTagText(node, 'NoReferencia'),
    emitidoPor: getTagText(node, 'EmitidoPor'),
    email: getTagText(node, 'Email'),
    telefono: getTagText(node, 'Telefono'),
    archivoNombre: getTagOrFallback(node, 'ArchivoNombre', 'Cargado_via_XML.xml'),
    archivoTamano: getTagOrFallback(node, 'ArchivoTamano', 'XML'),
    ncfTipo: (getTagText(node, 'NcfTipo') as DocumentoAdjuntoItem['ncfTipo']) || undefined,
    montoFacturaRD: hasTag(node, 'MontoFacturaRD') && getTagText(node, 'MontoFacturaRD') !== ''
      ? Number(getTagText(node, 'MontoFacturaRD'))
      : undefined,
  }));

  const estadoVal = getTagText(st, 'Estado') as DeclaracionDUA['estado'];
  const selVal = getTagText(st, 'Selectividad') as DeclaracionDUA['selectividad'];

  const merged: DeclaracionDUA = {
    ...baseDua,
    id: getTagText(cab, 'Id') || `dua-xml-${Date.now()}-${indexSuffix}`,
    noDeclaracion: getTagOrFallback(cab, 'NoDeclaracion', baseDua.noDeclaracion),
    fechaDeclaracion: getTagOrFallback(cab, 'FechaDeclaracion', baseDua.fechaDeclaracion),
    tipoDespacho: (getTagText(cab, 'TipoDespacho') as 'General' | 'Centro Logístico') || baseDua.tipoDespacho,
    adminCodigo: getTagOrFallback(cab, 'AdministracionCodigo', baseDua.adminCodigo),
    adminNombre: getTagOrFallback(cab, 'AdministracionNombre', baseDua.adminNombre),
    generarAuto: hasTag(cab, 'GenerarAuto') ? getTagText(cab, 'GenerarAuto') !== 'false' : baseDua.generarAuto,
    docEmbarque: getTagOrFallback(cab, 'DocEmbarque', baseDua.docEmbarque),
    depositoOrigenCodigo: getTagOrFallback(cab, 'DepositoOrigenCodigo', baseDua.depositoOrigenCodigo),
    depositoOrigenNombre: getTagOrFallback(cab, 'DepositoOrigenNombre', baseDua.depositoOrigenNombre),
    puertoSalidaCodigo: getTagOrFallback(cab, 'PuertoSalidaCodigo', baseDua.puertoSalidaCodigo),
    puertoSalidaNombre: getTagOrFallback(cab, 'PuertoSalidaNombre', baseDua.puertoSalidaNombre),
    paisDestinoCodigo: getTagOrFallback(cab, 'PaisDestinoCodigo', baseDua.paisDestinoCodigo),
    paisDestinoNombre: getTagOrFallback(cab, 'PaisDestinoNombre', baseDua.paisDestinoNombre),
    empresaTransportistaCodigo: getTagOrFallback(cab, 'EmpresaTransportistaCodigo', baseDua.empresaTransportistaCodigo),
    empresaTransportistaNombre: getTagOrFallback(cab, 'EmpresaTransportistaNombre', baseDua.empresaTransportistaNombre),
    noViajeVuelo: getTagOrFallback(cab, 'NoViajeVuelo', baseDua.noViajeVuelo),
    nacionalidadTransportistaCodigo: getTagOrFallback(cab, 'NacionalidadTransportistaCodigo', baseDua.nacionalidadTransportistaCodigo),
    nacionalidadTransportistaNombre: getTagOrFallback(cab, 'NacionalidadTransportistaNombre', baseDua.nacionalidadTransportistaNombre),
    medioTransporte: getTagOrFallback(cab, 'MedioTransporte', baseDua.medioTransporte),
    fechaLlegada: getTagOrFallback(cab, 'FechaLlegada', baseDua.fechaLlegada),
    exportadorNombre: getTagOrFallback(exp, 'Nombre', baseDua.exportadorNombre),
    exportadorDocTipo: (getTagText(exp, 'DocumentoTipo') as 'RNC' | 'CED') || baseDua.exportadorDocTipo,
    exportadorDocNumero: getTagOrFallback(exp, 'DocumentoNumero', baseDua.exportadorDocNumero),
    exportadorDireccion: getTagOrFallback(exp, 'Direccion', baseDua.exportadorDireccion),
    exportadorTelefono: getTagOrFallback(exp, 'Telefono', baseDua.exportadorTelefono),
    exportadorFax: getTagOrFallback(exp, 'Fax', baseDua.exportadorFax),
    exportadorEmail: getTagOrFallback(exp, 'Email', baseDua.exportadorEmail),
    agenteEmpresa: getTagOrFallback(ag, 'Empresa', baseDua.agenteEmpresa),
    agenteNombre: getTagOrFallback(ag, 'Nombre', baseDua.agenteNombre),
    agenteLicencia: getTagOrFallback(ag, 'Licencia', baseDua.agenteLicencia),
    agenteDocTipo: getTagOrFallback(ag, 'DocumentoTipo', baseDua.agenteDocTipo),
    agenteDocNumero: getTagOrFallback(ag, 'DocumentoNumero', baseDua.agenteDocNumero),
    compradorNombre: getTagOrFallback(cmp, 'Nombre', baseDua.compradorNombre),
    compradorNacionalidadCodigo: getTagOrFallback(cmp, 'NacionalidadCodigo', baseDua.compradorNacionalidadCodigo),
    compradorNacionalidadNombre: getTagOrFallback(cmp, 'NacionalidadNombre', baseDua.compradorNacionalidadNombre),
    compradorDocTipo: getTagOrFallback(cmp, 'DocumentoTipo', baseDua.compradorDocTipo),
    compradorDocNumero: getTagOrFallback(cmp, 'DocumentoNumero', baseDua.compradorDocNumero),
    regimenCodigo: getTagOrFallback(reg, 'RegimenCodigo', baseDua.regimenCodigo),
    regimenNombre: getTagOrFallback(reg, 'RegimenNombre', baseDua.regimenNombre),
    acuerdoCodigo: getTagOrFallback(reg, 'AcuerdoCodigo', baseDua.acuerdoCodigo),
    acuerdoNombre: getTagOrFallback(reg, 'AcuerdoNombre', baseDua.acuerdoNombre),
    detalles: hasTag(doc, 'Detalles') ? detalles : (detalles.length > 0 ? detalles : baseDua.detalles),
    aGranel: getTagText(doc, 'AGranel') === 'true',
    contenedores: hasTag(doc, 'Contenedores') ? contenedores : (contenedores.length > 0 ? contenedores : baseDua.contenedores),
    documentos: hasTag(doc, 'Documentos') ? documentos : (documentos.length > 0 ? documentos : baseDua.documentos),
    tasaCambio: getNumTagOrFallback(val, 'TasaCambio', baseDua.tasaCambio || 60.2),
    flete: getNumTagOrFallback(val, 'Flete', 0),
    seguro: getNumTagOrFallback(val, 'Seguro', 0),
    otroGasto: getNumTagOrFallback(val, 'OtroGasto', 0),
    pesoBrutoKg: getNumTagOrFallback(val, 'PesoBrutoKg', 0),
    observacion: getTagOrFallback(val, 'Observacion', baseDua.observacion),
    estado: estadoVal || baseDua.estado,
    selectividad: selVal || baseDua.selectividad,
    noSolicitudEntradaCarga: getTagOrFallback(st, 'NoSolicitudEntradaCarga', baseDua.noSolicitudEntradaCarga || '') || undefined,
    tasaDuaMonto: getNumTagOrFallback(st, 'TasaDuaMonto', baseDua.tasaDuaMonto || 300),
    tasaPagada: st ? getTagText(st, 'TasaPagada') === 'true' : baseDua.tasaPagada,
    metodoPago: getTagText(st, 'MetodoPago') || baseDua.metodoPago,
    referenciaPago: getTagText(st, 'ReferenciaPago') || baseDua.referenciaPago,
    fechaPresentacion: getTagText(st, 'FechaPresentacion') || baseDua.fechaPresentacion,
    fechaInspeccion: getTagText(st, 'FechaInspeccion') || baseDua.fechaInspeccion,
  };

  return recalculateDuaTotals(merged);
}

function parseImportacionElement(el: Element, indexSuffix = 0): DeclaracionImportacion {
  const cab = el.getElementsByTagName('CabeceraImportacion')[0] || el;
  const imp = el.getElementsByTagName('Importador')[0];
  const prov = el.getElementsByTagName('ProveedorExtranjero')[0];
  const liq = el.getElementsByTagName('LiquidacionImportacion')[0];

  const items: ImportacionItem[] = Array.from(el.getElementsByTagName('ItemImportacion')).map((node, idx) => ({
    id: `xml-imp-it-${Date.now()}-${indexSuffix}-${idx}`,
    sec: idx + 1,
    codigoSA: getTagText(node, 'CodigoSA') || '8471.30.00',
    descripcion: getTagText(node, 'Descripcion') || 'MERCANCÍA IMPORTADA',
    paisOrigenCodigo: getTagText(node, 'PaisOrigenCodigo') || '840',
    paisOrigenNombre: getTagText(node, 'PaisOrigenNombre') || 'ESTADOS UNIDOS',
    unidad: getTagText(node, 'Unidad') || 'Unidades',
    cantidad: Number(getTagText(node, 'Cantidad') || 1),
    fobTotalUsd: Number(getTagText(node, 'FobTotalUsd') || 0),
    pesoKg: Number(getTagText(node, 'PesoKg') || 0),
    tasaArancelPct: Number(getTagText(node, 'TasaArancelPct') || 0),
    tasaIscPct: Number(getTagText(node, 'TasaIscPct') || 0),
    aplicaPreferencia: getTagText(node, 'AplicaPreferencia') === 'true',
  }));

  return recalculateImportTotals({
    id: getTagText(cab, 'Id') || `imp-xml-${Date.now()}-${indexSuffix}`,
    fechaDeclaracion: getTagOrFallback(cab, 'FechaDeclaracion', getTodayDdMmYyyy()),
    noDeclaracion: hasTag(cab, 'NoDeclaracion') ? getTagText(cab, 'NoDeclaracion') : `10030-IC01-XML-${indexSuffix + 1}`,
    adminCodigo: getTagOrFallback(cab, 'AdminCodigo', '10030'),
    adminNombre: getTagOrFallback(cab, 'AdminNombre', 'ADMINISTRACION HAINA ORIENTAL'),
    regimenCodigo: getTagOrFallback(cab, 'RegimenCodigo', '01'),
    regimenNombre: getTagOrFallback(cab, 'RegimenNombre', 'IMPORTACION A CONSUMO'),
    acuerdoCodigo: getTagOrFallback(cab, 'AcuerdoCodigo', '0'),
    acuerdoNombre: getTagOrFallback(cab, 'AcuerdoNombre', 'SIN ACUERDO'),
    importadorNombre: getTagText(imp, 'Nombre'),
    importadorDocTipo: (getTagText(imp, 'DocumentoTipo') as 'RNC' | 'CED') || 'RNC',
    importadorDocNumero: getTagText(imp, 'DocumentoNumero'),
    importadorDireccion: getTagText(imp, 'Direccion'),
    importadorEmail: getTagText(imp, 'Email'),
    agenteNombre: getTagText(imp, 'AgenteNombre'),
    agenteLicencia: getTagText(imp, 'AgenteLicencia'),
    proveedorNombre: getTagText(prov, 'Nombre'),
    proveedorPaisCodigo: getTagOrFallback(prov, 'PaisCodigo', '840'),
    proveedorPaisNombre: getTagOrFallback(prov, 'PaisNombre', 'ESTADOS UNIDOS'),
    proveedorTaxId: getTagText(prov, 'TaxId'),
    docEmbarque: getTagText(cab, 'DocEmbarque'),
    noManifiesto: getTagText(cab, 'NoManifiesto'),
    puertoEmbarque: getTagText(cab, 'PuertoEmbarque'),
    puertoLlegadaCodigo: getTagOrFallback(cab, 'PuertoLlegadaCodigo', 'DOHAI'),
    puertoLlegadaNombre: getTagOrFallback(cab, 'PuertoLlegadaNombre', 'RIO HAINA'),
    almacenCodigo: getTagOrFallback(cab, 'AlmacenCodigo', 'ALM-HAI-01'),
    almacenNombre: getTagOrFallback(cab, 'AlmacenNombre', 'DEPOSITO FISCAL HAINA ORIENTAL (HIT)'),
    medioTransporte: getTagOrFallback(cab, 'MedioTransporte', '[HR32-1] MARÍTIMAS'),
    noContenedor: getTagText(cab, 'NoContenedor'),
    noChasis: getTagText(cab, 'NoChasis'),
    items,
    tasaCambio: getNumTagOrFallback(liq, 'TasaCambio', 60.2),
    fobTotalUsd: 0,
    fleteUsd: getNumTagOrFallback(liq, 'FleteUsd', 0),
    seguroUsd: getNumTagOrFallback(liq, 'SeguroUsd', 0),
    otrosGastosUsd: getNumTagOrFallback(liq, 'OtrosGastosUsd', 0),
    cifTotalUsd: 0,
    cifTotalRd: 0,
    arancelRd: 0,
    iscRd: 0,
    baseItbisRd: 0,
    itbisAduanasRd: 0,
    tasaServicioRd: getNumTagOrFallback(liq, 'TasaServicioRd', 1500),
    totalLiquidacionRd: 0,
    ncfImportacion606: getTagOrFallback(liq, 'NcfImportacion606', 'B0100000000'),
    observacion: getTagText(liq, 'Observacion'),
    estado: (getTagText(liq, 'Estado') as DeclaracionImportacion['estado']) || 'Temporal',
    selectividad: (getTagText(liq, 'Selectividad') as DeclaracionImportacion['selectividad']) || 'Pendiente',
    liquidacionPagada: getTagText(liq, 'LiquidacionPagada') === 'true',
    metodoPago: getTagText(liq, 'MetodoPago') || undefined,
    referenciaPago: getTagText(liq, 'ReferenciaPago') || undefined,
  });
}

export function parseDuaXml(
  xmlString: string,
  baseDua: DeclaracionDUA
): { dua?: DeclaracionDUA; customDb?: CustomDatabaseStore; error?: string } {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    const parserError = doc.getElementsByTagName('parsererror')[0];
    if (parserError) {
      return { error: 'El archivo XML contiene errores de sintaxis y no pudo ser procesado por SIGA.' };
    }

    const customDb = parseCustomDatabaseElement(doc);
    const firstDuaNode = doc.getElementsByTagName('DUAExportacion')[0] || doc;
    const dua = parseDuaElement(firstDuaNode, baseDua, 0);
    return { dua, customDb };
  } catch {
    return { error: 'No se pudo leer el archivo XML de DUA.' };
  }
}

export interface ParsedSigaPackage {
  kind: 'paquete' | 'dua-exportacion' | 'dua-importacion';
  studentInfo?: StudentReviewInfo;
  customDb: CustomDatabaseStore;
  duas: DeclaracionDUA[];
  importaciones: DeclaracionImportacion[];
  correcciones: SolicitudCorreccion[];
  cargaEntrada: CargaEntradaRegistro[];
  error?: string;
}

export function parseAnySigaXml(
  xmlString: string,
  fallbackDuaTemplate: DeclaracionDUA,
  fileName?: string
): ParsedSigaPackage {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    const parserError = doc.getElementsByTagName('parsererror')[0];
    if (parserError) {
      return {
        kind: 'paquete',
        customDb: { ...EMPTY_CUSTOM_DATABASE },
        duas: [],
        importaciones: [],
        correcciones: [],
        cargaEntrada: [],
        error: 'El archivo XML tiene errores de formato y no pudo ser leído.',
      };
    }

    const rootTag = doc.documentElement?.tagName || '';
    const customDb = parseCustomDatabaseElement(doc);
    const metaEl = doc.getElementsByTagName('MetaAlumno')[0];

    const duaNodes = Array.from(doc.getElementsByTagName('DUAExportacion'));
    const duas = duaNodes.map((node, idx) => parseDuaElement(node, fallbackDuaTemplate, idx));

    const impNodes = Array.from(doc.getElementsByTagName('DUAImportacion'));
    const importaciones = impNodes.map((node, idx) => parseImportacionElement(node, idx));

    const corrNodes = Array.from(doc.getElementsByTagName('SolicitudCorreccion'));
    const correcciones: SolicitudCorreccion[] = corrNodes.map((node, idx) => ({
      id: `corr-xml-${Date.now()}-${idx}`,
      sec: idx + 1,
      noSolicitudCorreccion: getTagText(node, 'NoSolicitudCorreccion') || `10030-IC14-XML-${idx + 1}`,
      fechaCorreccion: getTagText(node, 'FechaCorreccion') || getTodayDdMmYyyy(),
      fechaVencimiento: getTagText(node, 'FechaVencimiento') || getTodayDdMmYyyy(),
      fechaTermino: getTagText(node, 'FechaTermino'),
      tipoSolicitud: getTagText(node, 'TipoSolicitud') || 'Solicitud de Corrección para Declaración de Exportación',
      noFormularioReferencia: getTagText(node, 'NoFormularioReferencia'),
      tipoFormularioReferencia: getTagText(node, 'TipoFormularioReferencia') || 'Declaración de Exportación',
      adminCodigo: getTagText(node, 'AdminCodigo') || '10030',
      adminNombre: getTagText(node, 'AdminNombre') || 'ADMINISTRACION HAINA ORIENTAL',
      depositoDestinoCodigo: getTagText(node, 'DepositoDestinoCodigo'),
      depositoDestinoNombre: getTagText(node, 'DepositoDestinoNombre'),
      detalleCorreccion: getTagText(node, 'DetalleCorreccion'),
      estado: (getTagText(node, 'Estado') as SolicitudCorreccion['estado']) || 'Registrado/Aceptado',
    }));

    const cargaNodes = Array.from(doc.getElementsByTagName('CargaEntrada'));
    const cargaEntrada: CargaEntradaRegistro[] = cargaNodes.map((node, idx) => ({
      id: `cg-xml-${Date.now()}-${idx}`,
      sec: idx + 1,
      noSolicitud: getTagText(node, 'NoSolicitud') || `EGED-XML-${idx + 1}`,
      fechaTentativaEntrada: getTagText(node, 'FechaTentativaEntrada') || getTodayDdMmYyyy(),
      noDeclaracion: getTagText(node, 'NoDeclaracion'),
      aduanaSalidaCodigo: getTagText(node, 'AduanaSalidaCodigo') || '10030',
      aduanaSalidaNombre: getTagText(node, 'AduanaSalidaNombre') || 'ADMINISTRACION HAINA ORIENTAL',
      empresaTransportista: getTagText(node, 'EmpresaTransportista'),
      noViaje: getTagText(node, 'NoViaje') || 'N/A',
      tipoCarga: getTagText(node, 'TipoCarga') || 'Contenedorizada',
      noContenedor: getTagText(node, 'NoContenedor') || 'CARGA SUELTA',
      noPlaca: getTagText(node, 'NoPlaca') || '—',
      noSello: getTagText(node, 'NoSello') || '—',
      cantidadBultos: Number(getTagText(node, 'CantidadBultos') || 0),
      estadoSolicitud: (getTagText(node, 'EstadoSolicitud') as CargaEntradaRegistro['estadoSolicitud']) || 'Registro',
    }));

    const studentInfo: StudentReviewInfo | undefined = metaEl
      ? {
          nombreAlumno: getTagText(metaEl, 'NombreAlumno') || 'Alumno',
          cedulaAlumno: getTagText(metaEl, 'CedulaAlumno') || '—',
          perfilAlumno: (getTagText(metaEl, 'PerfilAlumno') as AduaneroProfile) || 'EXPORTADOR',
          empresaAlumno: getTagText(metaEl, 'EmpresaAlumno') || '—',
          rncAlumno: getTagText(metaEl, 'RncAlumno') || '—',
          fechaExportacion: getTagText(metaEl, 'FechaExportacion') || getTodayDdMmYyyy(),
          archivoOrigen: fileName,
          totalRncsAgregados: countCustomDatabaseItems(customDb),
          totalDuasExportacion: duas.length,
          totalImportaciones: importaciones.length,
          totalCorrecciones: correcciones.length,
        }
      : {
          nombreAlumno:
            duas[0]?.exportadorNombre || importaciones[0]?.importadorNombre || 'Archivo XML Importado',
          cedulaAlumno: '—',
          perfilAlumno: importaciones.length > 0 && duas.length === 0 ? 'IMPORTADOR' : 'EXPORTADOR',
          empresaAlumno:
            duas[0]?.exportadorNombre || importaciones[0]?.importadorNombre || '—',
          rncAlumno:
            duas[0]?.exportadorDocNumero || importaciones[0]?.importadorDocNumero || '—',
          fechaExportacion: getTodayDdMmYyyy(),
          archivoOrigen: fileName,
          totalRncsAgregados: countCustomDatabaseItems(customDb),
          totalDuasExportacion: duas.length,
          totalImportaciones: importaciones.length,
          totalCorrecciones: correcciones.length,
        };

    const kind: ParsedSigaPackage['kind'] =
      rootTag === 'DUAImportacion'
        ? 'dua-importacion'
        : rootTag === 'DUAExportacion'
        ? 'dua-exportacion'
        : 'paquete';

    return {
      kind,
      studentInfo,
      customDb,
      duas,
      importaciones,
      correcciones,
      cargaEntrada,
    };
  } catch {
    return {
      kind: 'paquete',
      customDb: { ...EMPTY_CUSTOM_DATABASE },
      duas: [],
      importaciones: [],
      correcciones: [],
      cargaEntrada: [],
      error: 'Error inesperado al procesar el archivo XML.',
    };
  }
}

export function extractCustomEntitiesFromDua(
  dua: DeclaracionDUA,
  baseDb: CustomDatabaseStore
): CustomDatabaseStore {
  const incoming: Partial<CustomDatabaseStore> = {
    rncsEmpresas: [],
    administraciones: [],
    puertos: [],
    paises: [],
    transportistas: [],
    compradores: [],
    regimenes: [],
    acuerdos: [],
    codigosSa: [],
    productos: [],
  };

  if (dua.exportadorNombre.trim() || dua.exportadorDocNumero.trim()) {
    const num = dua.exportadorDocNumero.trim();
    const nom = dua.exportadorNombre.trim().toUpperCase();
    const inOfficial = EXPORTADORES_CATALOGO.some(
      (e) =>
        (num && e.documentoNumero === num && e.nombre.toUpperCase() === nom) ||
        (!num && e.nombre.toUpperCase() === nom)
    );
    if (!inOfficial && nom) {
      incoming.rncsEmpresas!.push({
        codigo: `EXP-DUA-${num || Date.now().toString().slice(-4)}`,
        tipo: 'EXPORTADOR / DUA',
        documentoTipo: dua.exportadorDocTipo || 'RNC',
        documentoNumero: num || '000000000',
        nombre: nom,
        certificaciones: 'REGISTRO DUA',
        direccion: dua.exportadorDireccion.trim() || 'República Dominicana',
        ciudad: 'SANTO DOMINGO',
        zona: 'N/A',
        telefono: dua.exportadorTelefono.trim(),
        fax: dua.exportadorFax.trim(),
        email: dua.exportadorEmail.trim(),
        paisCodigo: '214',
        paisNombre: 'REPÚBLICA DOMINICANA',
      });
    }
  }

  if (dua.adminCodigo.trim() && dua.adminNombre.trim()) {
    const cod = dua.adminCodigo.trim();
    const nom = dua.adminNombre.trim().toUpperCase();
    if (!ADMINISTRACIONES_ADUANA.some((a) => a.codigo === cod && a.nombre.toUpperCase() === nom)) {
      incoming.administraciones!.push({
        codigo: cod,
        nombre: nom,
        localizacion: 'República Dominicana',
        tipo: 'Marítima',
        puertoDefault: dua.puertoSalidaCodigo || 'DOHAI',
      });
    }
  }

  for (const [codRaw, nomRaw, tipoUso] of [
    [dua.depositoOrigenCodigo, dua.depositoOrigenNombre, 'Depósito'] as const,
    [dua.puertoSalidaCodigo, dua.puertoSalidaNombre, 'Terminal Marítimo'] as const,
  ]) {
    if (codRaw.trim() && nomRaw.trim()) {
      const cod = codRaw.trim().toUpperCase();
      const nom = nomRaw.trim().toUpperCase();
      if (!PUERTOS_CATALOGO.some((p) => p.codigoPuerto.toUpperCase() === cod && p.nombrePuerto.toUpperCase() === nom)) {
        incoming.puertos!.push({
          tipoPuertoUso: tipoUso,
          codigoPuerto: cod,
          nombrePuerto: nom,
          codigoInternacional: cod,
          nombreInternacional: nom,
          paisCodigo: '214',
          paisNombre: 'REPÚBLICA DOMINICANA',
        });
      }
    }
  }

  for (const [codRaw, nomRaw] of [
    [dua.paisDestinoCodigo, dua.paisDestinoNombre],
    [dua.nacionalidadTransportistaCodigo, dua.nacionalidadTransportistaNombre],
  ]) {
    if (nomRaw.trim()) {
      const cod = codRaw.trim() || '999';
      const nom = nomRaw.trim().toUpperCase();
      if (!PAISES_CATALOGO.some((p) => p.nombre.toUpperCase() === nom)) {
        incoming.paises!.push({ codigo: cod, nombre: nom, iso2: nom.slice(0, 2) });
      }
    }
  }

  if (dua.empresaTransportistaNombre.trim()) {
    const cod = dua.empresaTransportistaCodigo.trim().toUpperCase() || `TRS-${Date.now().toString().slice(-4)}`;
    const nom = dua.empresaTransportistaNombre.trim().toUpperCase();
    if (!TRANSPORTISTAS_CATALOGO.some((t) => t.nombre.toUpperCase() === nom)) {
      incoming.transportistas!.push({
        codigo: cod,
        tipo: 'Naviera / Transportista',
        documentoTipo: 'RNC',
        documentoNumero: cod,
        nombre: nom,
        certificaciones: 'REGISTRO DUA',
        nacionalidadCodigo: dua.nacionalidadTransportistaCodigo || '214',
        nacionalidadNombre: dua.nacionalidadTransportistaNombre || 'REPÚBLICA DOMINICANA',
        medioDefault: dua.medioTransporte || '[HR32-1] MARÍTIMAS',
      });
    }
  }

  if (dua.compradorNombre.trim()) {
    const nom = dua.compradorNombre.trim().toUpperCase();
    const docNum = dua.compradorDocNumero.trim() || 'TID-MANUAL';
    if (!COMPRADORES_CATALOGO.some((c) => c.nombre.toUpperCase() === nom && c.documentoNumero === docNum)) {
      incoming.compradores!.push({
        codigo: `CMP-DUA-${Date.now().toString().slice(-4)}`,
        tipo: 'Empresa Compradora',
        documentoTipo: (dua.compradorDocTipo as 'TID' | 'PASAPORTE' | 'RNC') || 'TID',
        documentoNumero: docNum,
        nombre: nom,
        certificaciones: 'VERIFICADO',
        nacionalidadCodigo: dua.compradorNacionalidadCodigo || '840',
        nacionalidadNombre: dua.compradorNacionalidadNombre.trim().toUpperCase() || 'ESTADOS UNIDOS',
        direccion: 'EXTRANJERO',
        email: '',
      });
    }
  }

  if (dua.regimenCodigo.trim() && dua.regimenNombre.trim()) {
    const cod = dua.regimenCodigo.trim();
    const nom = dua.regimenNombre.trim().toUpperCase();
    if (!REGIMENES_ADUANEROS.some((r) => r.codigo === cod && r.nombre.toUpperCase() === nom)) {
      incoming.regimenes!.push({ codigo: cod, nombre: nom, descripcion: 'Régimen capturado en DUA' });
    }
  }

  if (dua.acuerdoCodigo.trim() && dua.acuerdoNombre.trim()) {
    const cod = dua.acuerdoCodigo.trim();
    const nom = dua.acuerdoNombre.trim().toUpperCase();
    if (!ACUERDOS_COMERCIALES.some((a) => a.codigo === cod && a.nombre.toUpperCase() === nom)) {
      incoming.acuerdos!.push({ codigo: cod, nombre: nom, descripcion: 'Acuerdo capturado en DUA' });
    }
  }

  for (const det of dua.detalles) {
    if (det.codigoSA.trim()) {
      const sa = det.codigoSA.trim();
      if (!CODIGOS_SA_CATALOGO.some((c) => c.codigo === sa)) {
        incoming.codigosSa!.push({
          codigo: sa,
          categoria: det.saCategoria || det.productoNombre || 'Mercancía DUA',
          subCategoria: det.especificacion || 'Capturado en DUA',
          unidadDefault: det.unidad || 'Unidades',
        });
      }
    }
    if (det.productoNombre.trim()) {
      const nom = det.productoNombre.trim().toUpperCase();
      if (!PRODUCTOS_CATALOGO.some((p) => p.nombreProducto.toUpperCase() === nom && p.codigoSA === det.codigoSA)) {
        incoming.productos!.push({
          codigoProducto: det.codigoProducto || `PRT-DUA-${det.sec}`,
          codigoSA: det.codigoSA || '9999.00.00',
          nombreProducto: nom,
          marca: det.marca || 'N/A',
          modelo: det.modelo || 'N/A',
          origenCodigo: det.paisOrigenCodigo || '214',
          origenNombre: det.paisOrigenNombre || 'REPÚBLICA DOMINICANA',
          unidad: det.unidad || 'Unidades',
          organica: det.organica,
          especificacion: det.especificacion || nom,
        });
      }
    }
  }

  return mergeCustomDatabases(baseDb, incoming);
}

export function extractCustomEntitiesFromImportacion(
  imp: DeclaracionImportacion,
  baseDb: CustomDatabaseStore
): CustomDatabaseStore {
  const incoming: Partial<CustomDatabaseStore> = {
    rncsEmpresas: [],
    administraciones: [],
    regimenes: [],
    almacenes: [],
    puertos: [],
    acuerdos: [],
    proveedores: [],
    paises: [],
    codigosSa: [],
  };

  if (imp.importadorNombre.trim() || imp.importadorDocNumero.trim()) {
    const num = imp.importadorDocNumero.trim();
    const nom = imp.importadorNombre.trim().toUpperCase();
    const inOfficial = EXPORTADORES_CATALOGO.some(
      (e) =>
        (num && e.documentoNumero === num && e.nombre.toUpperCase() === nom) ||
        (!num && e.nombre.toUpperCase() === nom)
    );
    if (!inOfficial && nom) {
      incoming.rncsEmpresas!.push({
        codigo: `IMP-DUA-${num || Date.now().toString().slice(-4)}`,
        tipo: 'IMPORTADOR / DUA',
        documentoTipo: imp.importadorDocTipo || 'RNC',
        documentoNumero: num || '000000000',
        nombre: nom,
        certificaciones: 'REGISTRO IMPORTADOR',
        direccion: imp.importadorDireccion.trim() || 'República Dominicana',
        ciudad: 'SANTO DOMINGO',
        zona: 'N/A',
        telefono: '',
        fax: '',
        email: imp.importadorEmail.trim(),
        paisCodigo: '214',
        paisNombre: 'REPÚBLICA DOMINICANA',
      });
    }
  }

  if (imp.adminCodigo.trim() && imp.adminNombre.trim()) {
    const cod = imp.adminCodigo.trim();
    const nom = imp.adminNombre.trim().toUpperCase();
    if (!ADMINISTRACIONES_ADUANA.some((a) => a.codigo === cod && a.nombre.toUpperCase() === nom)) {
      incoming.administraciones!.push({
        codigo: cod,
        nombre: nom,
        localizacion: 'República Dominicana',
        tipo: 'Marítima',
        puertoDefault: imp.puertoLlegadaCodigo || 'DOHAI',
      });
    }
  }

  if (imp.regimenCodigo.trim() && imp.regimenNombre.trim()) {
    const cod = imp.regimenCodigo.trim();
    const nom = imp.regimenNombre.trim().toUpperCase();
    if (![...REGIMENES_ADUANEROS, ...REGIMENES_IMPORTACION].some((r) => r.codigo === cod && r.nombre.toUpperCase() === nom)) {
      incoming.regimenes!.push({ codigo: cod, nombre: nom, descripcion: 'Régimen capturado en Importación' });
    }
  }

  if (imp.almacenCodigo.trim() && imp.almacenNombre.trim()) {
    const cod = imp.almacenCodigo.trim();
    const nom = imp.almacenNombre.trim().toUpperCase();
    if (!ALMACENES_IMPORTACION.some((a) => a.codigo === cod && a.nombre.toUpperCase() === nom)) {
      incoming.almacenes!.push({
        codigo: cod,
        nombre: nom,
        adminCodigo: imp.adminCodigo || '10030',
        tipo: 'Depósito Fiscal',
      });
    }
  }

  if (imp.puertoLlegadaCodigo.trim() && imp.puertoLlegadaNombre.trim()) {
    const cod = imp.puertoLlegadaCodigo.trim().toUpperCase();
    const nom = imp.puertoLlegadaNombre.trim().toUpperCase();
    if (!PUERTOS_CATALOGO.some((p) => p.codigoPuerto.toUpperCase() === cod && p.nombrePuerto.toUpperCase() === nom)) {
      incoming.puertos!.push({
        tipoPuertoUso: 'Terminal Marítimo',
        codigoPuerto: cod,
        nombrePuerto: nom,
        codigoInternacional: cod,
        nombreInternacional: nom,
        paisCodigo: '214',
        paisNombre: 'REPÚBLICA DOMINICANA',
      });
    }
  }

  if (imp.acuerdoCodigo.trim() && imp.acuerdoNombre.trim()) {
    const cod = imp.acuerdoCodigo.trim();
    const nom = imp.acuerdoNombre.trim().toUpperCase();
    if (!ACUERDOS_COMERCIALES.some((a) => a.codigo === cod && a.nombre.toUpperCase() === nom)) {
      incoming.acuerdos!.push({ codigo: cod, nombre: nom, descripcion: 'Acuerdo capturado en Importación' });
    }
  }

  if (imp.proveedorNombre.trim()) {
    const nom = imp.proveedorNombre.trim().toUpperCase();
    if (!PROVEEDORES_EXTRANJEROS.some((p) => p.nombre.toUpperCase() === nom)) {
      incoming.proveedores!.push({
        codigo: `PRV-IMP-${Date.now().toString().slice(-4)}`,
        nombre: nom,
        paisCodigo: imp.proveedorPaisCodigo || '840',
        paisNombre: imp.proveedorPaisNombre || 'ESTADOS UNIDOS',
        taxId: imp.proveedorTaxId || 'TAX-MANUAL',
        direccion: 'EXTRANJERO',
        email: '',
      });
    }
  }

  if (imp.proveedorPaisNombre.trim()) {
    const nom = imp.proveedorPaisNombre.trim().toUpperCase();
    if (!PAISES_CATALOGO.some((p) => p.nombre.toUpperCase() === nom)) {
      incoming.paises!.push({
        codigo: imp.proveedorPaisCodigo || '999',
        nombre: nom,
        iso2: nom.slice(0, 2),
      });
    }
  }

  return mergeCustomDatabases(baseDb, incoming);
}

export function buildDgii607Line(dua: DeclaracionDUA, ncfOverride?: string): string {
  const docDgii = dua.documentos.find((d) =>
    d.noReferencia.toUpperCase().startsWith('E46') || d.noReferencia.toUpperCase().startsWith('B16')
  );
  const ncf = (ncfOverride || docDgii?.noReferencia || 'E460000000001').toUpperCase();
  const taxId = (dua.compradorDocNumero || '111111111').replace(/\s+/g, '');
  const tipoId = '3'; // 3 = Extranjero / Pasaporte / TID en Formato 607 DGII
  const parts = dua.fechaDeclaracion.split('/');
  const yyyymmdd = parts.length === 3 ? `${parts[2]}${parts[1]}${parts[0]}` : '20261110';
  const montoFacturadoRd = (dua.valorFobTotal * dua.tasaCambio).toFixed(2);
  // RNC/Cedula o Pasaporte | Tipo Id | NCF | NCF Modificado | Tipo Ingreso (01 Operaciones) | Fecha Comprobante | Fecha Retencion | Monto Facturado | ITBIS Facturado (0.00 Exportacion)
  return `${taxId}|${tipoId}|${ncf}||01|${yyyymmdd}||${montoFacturadoRd}|0.00`;
}

