/* =====================================================================
   TECNO AUDIT · Datos base de la auditoría
   Fuente: TecnoSupplier_Matriz_Rubrica_Integrada.xlsx (hojas 00–07) e
   Informe Final Unificado (corte 07/12/2026).
   Las referencias COBIT/ISO por control son correspondencias orientativas
   elaboradas a partir de la hoja 06_COBIT_ISO; no constituyen certificación.
   ===================================================================== */
(function () {
  'use strict';

  const REF_DATE = '2026-12-07';

  /* ---------- Catálogos ---------- */
  const AREAS = [
    { id: 'GOB', name: 'Gobierno y gestión de TI', excel: 'Gobierno' },
    { id: 'SOP', name: 'Función de TI y soporte técnico', excel: 'Servicios' },
    { id: 'APL', name: 'Aplicaciones y sistemas empresariales', excel: 'Sistemas' },
    { id: 'INF', name: 'Infraestructura y activos tecnológicos', excel: 'Infraestructura' },
    { id: 'RES', name: 'Procesamiento de información, respaldos y continuidad', excel: 'Continuidad' },
    { id: 'SEG', name: 'Seguridad lógica y física', excel: 'Acceso' }
  ];

  const RESULTS = ['Sustentado', 'Parcial', 'Sin soporte suficiente', 'Pendiente de evaluación'];
  const SUPPORT_TYPES = ['Documento', 'Documento + declaración', 'Documento indirecto', 'Declaración', 'Prueba técnica', 'Observación directa', 'No aportado'];
  const PRIORITIES = ['Alta', 'Media', 'Baja'];
  const FINDING_TYPES = ['Observación preliminar', 'Hallazgo confirmado'];
  const FINDING_STATUS = ['Abierta', 'En validación con la empresa', 'Atendida', 'Cerrada'];
  /* Estados del seguimiento de recomendaciones (esquema v2) */
  const ACTION_STATUS = ['Pendiente', 'En proceso', 'Implementada', 'Verificada y cerrada', 'Implementación rechazada', 'No aplicable'];
  const ACTION_NATURE = ['Recomendación de verificación', 'Recomendación de mejora', 'Corrección de deficiencia comprobada'];
  const RISK_TREATMENT = ['Mitigar', 'Aceptar', 'Transferir', 'Evitar', 'Por definir'];
  const RISK_STATUS = ['Identificado', 'En tratamiento', 'Monitoreado', 'Cerrado'];
  const RISK_RATING = ['Pendiente de calificación', 'Calificación preliminar', 'Calificación validada'];
  const EVIDENCE_TYPES = ['Manual corporativo', 'Política corporativa', 'Manual de usuario', 'Información proporcionada (declaración)', 'Registro de sistema', 'Acta / reporte', 'Prueba técnica', 'Observación directa'];
  const EVIDENCE_STATUS = ['Revisado (documental)', 'Declaración no verificada', 'Pendiente de obtener', 'Pendiente de verificar', 'Aceptada en verificación', 'Insuficiente (implementación rechazada)', 'Validado con prueba', 'Rechazado / no aplicable'];

  const COBIT = [
    { code: 'EDM01', name: 'Asegurar el establecimiento y el mantenimiento del marco de gobierno', domain: 'EDM', use: 'Estructura de gobierno de TI, políticas y responsabilidades (IT-M-01, IT-PO-02).' },
    { code: 'EDM03', name: 'Asegurar la optimización del riesgo', domain: 'EDM', use: 'Marco de referencia para la valoración cualitativa de riesgos (sección 12 del informe). No se evaluó con controles específicos de la matriz.' },
    { code: 'APO01', name: 'Gestionar el marco de gestión de I&T', domain: 'APO', use: 'Manual General IT-M-01 y marco de políticas IT-PO-01 a IT-PO-10.' },
    { code: 'APO02', name: 'Gestionar la estrategia', domain: 'APO', use: 'Contexto de alineación de TI con el negocio. No se recibió plan estratégico de TI: no hay control específico evaluado (limitación).' },
    { code: 'APO09', name: 'Gestionar los acuerdos de servicio', domain: 'APO', use: 'Tiempo objetivo de soporte (IT-M-01 §2.8) e indicadores de servicio.' },
    { code: 'APO12', name: 'Gestionar el riesgo', domain: 'APO', use: 'Identificación de escenarios de riesgo y plan de tratamiento (módulos de riesgos y plan de acción).' },
    { code: 'APO13', name: 'Gestionar la seguridad', domain: 'APO', use: 'Política de seguridad informática IT-PO-02 y clasificación de información.' },
    { code: 'APO14', name: 'Gestionar los datos', domain: 'APO', use: 'Clasificación y protección de la información (IT-PO-08).' },
    { code: 'BAI06', name: 'Gestionar los cambios de TI', domain: 'BAI', use: 'Gestión formal de cambios IT-PO-06 y cambios de la migración a la nube.' },
    { code: 'BAI09', name: 'Gestionar los activos', domain: 'BAI', use: 'Inventario y entrega de equipos mediante ITMA (IT-PO-10).' },
    { code: 'BAI10', name: 'Gestionar la configuración', domain: 'BAI', use: 'Topología híbrida e inventario de cargas migradas.' },
    { code: 'DSS01', name: 'Gestionar las operaciones', domain: 'DSS', use: 'Operación de servidores corporativo/planta y condiciones ambientales.' },
    { code: 'DSS02', name: 'Gestionar las peticiones y los incidentes de servicio', domain: 'DSS', use: 'Mesa de ayuda Freshservice (IT-M-05), tickets por correo.' },
    { code: 'DSS04', name: 'Gestionar la continuidad', domain: 'DSS', use: 'Respaldos semanales local/nube, restauración, simulacros (IT-PO-02, IT-M-01 §2.9).' },
    { code: 'DSS05', name: 'Gestionar los servicios de seguridad', domain: 'DSS', use: 'Cuentas, contraseñas, MFA, VPN Check Point, Active Directory y seguridad física.' },
    { code: 'DSS06', name: 'Gestionar los controles de procesos de negocio', domain: 'DSS', use: 'SAP Business One: roles, trazabilidad y flujo de órdenes de venta (IT-M-08).' },
    { code: 'MEA01', name: 'Gestionar la monitorización del desempeño y la conformidad', domain: 'MEA', use: 'Indicadores reales de soporte y seguimiento del plan de acción.' }
  ];

  const ISO = [
    { code: '5.1', name: 'Políticas de seguridad de la información', theme: 'Organizacional' },
    { code: '5.2', name: 'Funciones y responsabilidades de seguridad de la información', theme: 'Organizacional' },
    { code: '5.3', name: 'Segregación de funciones', theme: 'Organizacional' },
    { code: '5.9', name: 'Inventario de información y otros activos asociados', theme: 'Organizacional' },
    { code: '5.10', name: 'Uso aceptable de la información y otros activos asociados', theme: 'Organizacional' },
    { code: '5.12', name: 'Clasificación de la información', theme: 'Organizacional' },
    { code: '5.15', name: 'Control de acceso', theme: 'Organizacional' },
    { code: '5.16', name: 'Gestión de identidades', theme: 'Organizacional' },
    { code: '5.17', name: 'Información de autenticación', theme: 'Organizacional' },
    { code: '5.18', name: 'Derechos de acceso', theme: 'Organizacional' },
    { code: '5.23', name: 'Seguridad de la información para el uso de servicios en la nube', theme: 'Organizacional' },
    { code: '5.24', name: 'Planificación y preparación de la gestión de incidentes de seguridad de la información', theme: 'Organizacional' },
    { code: '5.29', name: 'Seguridad de la información durante una interrupción', theme: 'Organizacional' },
    { code: '5.30', name: 'Preparación de las TIC para la continuidad del negocio', theme: 'Organizacional' },
    { code: '5.37', name: 'Procedimientos operativos documentados', theme: 'Organizacional' },
    { code: '6.7', name: 'Trabajo remoto', theme: 'Personas' },
    { code: '6.8', name: 'Notificación de eventos de seguridad de la información', theme: 'Personas' },
    { code: '7.1', name: 'Perímetros de seguridad física', theme: 'Físico' },
    { code: '7.2', name: 'Controles físicos de entrada', theme: 'Físico' },
    { code: '7.4', name: 'Monitoreo de la seguridad física', theme: 'Físico' },
    { code: '7.5', name: 'Protección contra amenazas físicas y ambientales', theme: 'Físico' },
    { code: '7.11', name: 'Servicios de suministro', theme: 'Físico' },
    { code: '8.2', name: 'Derechos de acceso privilegiado', theme: 'Tecnológico' },
    { code: '8.5', name: 'Autenticación segura', theme: 'Tecnológico' },
    { code: '8.8', name: 'Gestión de vulnerabilidades técnicas', theme: 'Tecnológico' },
    { code: '8.9', name: 'Gestión de la configuración', theme: 'Tecnológico' },
    { code: '8.13', name: 'Respaldo de la información', theme: 'Tecnológico' },
    { code: '8.15', name: 'Registro de eventos (logging)', theme: 'Tecnológico' },
    { code: '8.16', name: 'Actividades de monitoreo', theme: 'Tecnológico' },
    { code: '8.20', name: 'Seguridad de redes', theme: 'Tecnológico' },
    { code: '8.32', name: 'Gestión de cambios', theme: 'Tecnológico' }
  ];

  /* Temas de seguridad evaluados (Módulo 5). Los controles se relacionan por código. */
  const ISO_TOPICS = [
    { id: 'T1', name: 'Gestión de identidades', iso: ['5.16'], controls: ['C05', 'C12'] },
    { id: 'T2', name: 'Control de acceso y acceso remoto', iso: ['5.15', '6.7', '8.20'], controls: ['C02', 'C08', 'C09'] },
    { id: 'T3', name: 'Autenticación', iso: ['5.17', '8.5'], controls: ['C06', 'C07'] },
    { id: 'T4', name: 'Derechos de acceso y segregación', iso: ['5.18', '5.3', '8.2'], controls: ['C05', 'C10'] },
    { id: 'T5', name: 'Inventario de activos', iso: ['5.9'], controls: ['C13', 'C14', 'C23'] },
    { id: 'T6', name: 'Respaldos', iso: ['8.13'], controls: ['C17', 'C18', 'C19'] },
    { id: 'T7', name: 'Gestión de vulnerabilidades', iso: ['8.8'], controls: [], note: 'No se realizó análisis de vulnerabilidades ni se recibieron reportes de escaneo. Tema fuera del alcance ejecutado; no se emite conclusión.' },
    { id: 'T8', name: 'Registros de eventos', iso: ['8.15', '8.16'], controls: ['C11'] },
    { id: 'T9', name: 'Seguridad física', iso: ['7.1', '7.2', '7.4', '7.5', '7.11'], controls: ['C15', 'C16'] },
    { id: 'T10', name: 'Continuidad y recuperación', iso: ['5.29', '5.30'], controls: ['C19', 'C20'] }
  ];

  /* ---------- Controles (hoja 01_CONTROLES) ---------- */
  const c = (code, area, name, objective, cobit, iso, evidence, source, supportType, result, priority, finding, recommendation, notes) => ({
    code, area, name, objective,
    description: name + '. Resultado sustentado según matriz: ' + evidence,
    cobit, iso, evidence, source, supportType, result, priority, finding,
    auditorNotes: notes, recommendation, updatedAt: REF_DATE
  });

  const CONTROLS = [
    c('C01', 'GOB', 'Existe un marco general formal de TI', 'Verificar que la función de TI opere bajo un marco formal con objetivos, responsabilidades y alcance definidos.', 'EDM01, APO01', 'A.5.1, A.5.2', 'Manual de políticas TI con objetivos, responsabilidades y alcance', 'IT-M-01', 'Documento', 'Sustentado', 'Baja', '', 'Confirmar versión vigente aprobada', 'Diseño documentado'),
    c('C02', 'GOB', 'Política de seguridad informática', 'Comprobar la existencia de una política corporativa que regule credenciales, información y uso de sistemas.', 'APO13, DSS05', 'A.5.1, A.5.10', 'Política corporativa regula credenciales, información y uso de sistemas', 'IT-PO-02', 'Documento', 'Sustentado', 'Baja', '', 'Comprobar difusión y aceptación', 'Diseño documentado'),
    c('C03', 'GOB', 'Clasificación y protección de la información', 'Comprobar que la información se clasifique según su sensibilidad y criticidad.', 'APO14, APO13', 'A.5.12', 'Política establece clasificación según sensibilidad y criticidad', 'IT-PO-08', 'Documento', 'Sustentado', 'Media', '', 'Revisar muestras de clasificación', 'Diseño documentado'),
    c('C04', 'GOB', 'Gestión formal de cambios TI', 'Verificar que los cambios de TI se soliciten, autoricen, prueben y cuenten con plan de reversión.', 'BAI06', 'A.8.32', 'IT-PO-06 prescribe solicitud, autorización, pruebas y reversión', 'IT-PO-06', 'Documento', 'Sustentado', 'Alta', 'H08', 'Solicitar cambios de la migración cloud', 'Diseño documentado'),
    c('C05', 'SEG', 'Altas y bajas de cuentas de usuario', 'Verificar que la creación y baja de cuentas siga un flujo autorizado con responsabilidades definidas.', 'DSS05', 'A.5.16, A.5.18', 'IT-PO-04 define formularios de alta y baja y responsabilidad RR. HH.', 'IT-PO-04', 'Documento', 'Sustentado', 'Alta', '', 'Revisar muestra anonimizada de altas/bajas', 'Diseño documentado'),
    c('C06', 'SEG', 'Política de contraseñas', 'Comprobar la existencia de reglas formales de construcción y uso de contraseñas.', 'DSS05', 'A.5.17', 'Existe política específica con longitud mínima y recomendaciones', 'IT-PO-03', 'Documento', 'Sustentado', 'Media', '', 'Confirmar parámetros realmente configurados', 'Diseño documentado'),
    c('C07', 'SEG', 'Procedimiento de autenticación adicional', 'Verificar la existencia de un procedimiento de autenticación multifactor.', 'DSS05', 'A.5.17, A.8.5', 'Manual instruye configuración de Microsoft Authenticator', 'Manual de Configuracion de Outlook 365', 'Documento', 'Sustentado', 'Alta', 'H05', 'Validar cobertura obligatoria de MFA', 'Procedimiento documentado, cobertura no probada'),
    c('C08', 'SEG', 'Acceso remoto VPN controlado', 'Comprobar que el acceso remoto se realice por un canal controlado.', 'DSS05', 'A.6.7, A.8.20', 'Manual especifica acceso remoto mediante Check Point', 'IT-M-04', 'Documento', 'Sustentado', 'Media', '', 'Comprobar registros y grupos habilitados', 'Procedimiento documentado'),
    c('C09', 'APL', 'Aplicativo SAP Business One', 'Identificar el ERP, su administración y el procedimiento de acceso y operación.', 'DSS06', 'A.5.9, A.5.15', 'Manual operativo SAP B1; se informó que IT administra SAP', 'IT-M-08 + información proporcionada', 'Documento + declaración', 'Sustentado', 'Media', '', 'Revisar inventario de usuarios SAP', 'Sistema y procedimiento identificados'),
    c('C10', 'APL', 'Roles y segregación de funciones SAP', 'Verificar que los perfiles de SAP respeten segregación de funciones y mínimo privilegio.', 'DSS05, DSS06', 'A.5.3, A.5.18, A.8.2', 'Se documenta uso de SAP, sin matriz de privilegios recibida', 'IT-M-08 (indirecto)', 'Documento indirecto', 'Parcial', 'Alta', 'H04', 'Obtener perfiles y matriz de roles SAP', 'Sustento parcial'),
    c('C11', 'APL', 'Trazabilidad y bitácoras de SAP', 'Verificar que las operaciones en SAP queden registradas con usuario, fecha y acción.', 'DSS06', 'A.8.15, A.8.16', 'Manual explica operaciones, no se aportó registro de auditoría', 'IT-M-08 (indirecto)', 'Documento indirecto', 'Parcial', 'Alta', 'H04', 'Solicitar log de cambios/transacciones', 'Sustento parcial'),
    c('C12', 'APL', 'Uso de Active Directory', 'Identificar el uso de un directorio corporativo para la autenticación de sistemas.', 'DSS05', 'A.5.16, A.8.5', 'Manual de evaluación de desempeño describe inicio con cuenta AD', 'IT-M-02', 'Documento', 'Sustentado', 'Media', '', 'Verificar integración y controles de autenticación', 'Diseño documentado'),
    c('C13', 'INF', 'Ubicación y modalidad de servidores', 'Conocer la arquitectura de servidores (corporativo, planta y nube) y sus responsables.', 'BAI10, DSS01', 'A.5.9, A.5.23', 'Se informó servidor en edificio corporativo, otro en planta y servicios cloud', 'Información proporcionada', 'Declaración', 'Parcial', 'Alta', 'H01', 'Solicitar diagrama con sistemas y responsables', 'Situación operativa declarada'),
    c('C14', 'INF', 'Inventario de cargas y cambios cloud', 'Verificar la existencia de un inventario de cargas migradas y diagrama actualizado.', 'BAI10, BAI06', 'A.5.23, A.8.9', 'No se proporcionó un inventario de migración o diagrama actualizado', 'Sin fuente específica recibida', 'No aportado', 'Sin soporte suficiente', 'Alta', 'H01', 'Validar alcance y respaldo de migración', 'Sin soporte aportado; no implica inexistencia'),
    c('C15', 'INF', 'Seguridad física de servidores', 'Verificar restricciones de acceso y vigilancia en áreas de servidores.', 'DSS05', 'A.7.1, A.7.2, A.7.4', 'Se indicó control de acceso restringido y cámaras', 'Información proporcionada', 'Declaración', 'Parcial', 'Media', 'H07', 'Verificar accesos, visitas y retención CCTV', 'Situación operativa declarada'),
    c('C16', 'INF', 'Energía, clima e incendios del CPD', 'Verificar protecciones ambientales del centro de procesamiento de datos.', 'DSS01', 'A.7.5, A.7.11', 'IT-PO-02 contempla UPS, extinción y aire; no hubo inspección', 'IT-PO-02 apartado 5', 'Documento indirecto', 'Parcial', 'Alta', 'H07', 'Revisar UPS y mantenimiento ambiental', 'Requisito normativo interno, no prueba técnica'),
    c('C17', 'RES', 'Periodicidad de copias de seguridad', 'Conocer la frecuencia y automatización de las copias de seguridad.', 'DSS04', 'A.8.13', 'Se reportaron respaldos automáticos semanales', 'Información proporcionada', 'Declaración', 'Parcial', 'Alta', 'H02', 'Pedir registro de tareas exitosas y fallidas', 'Operación referida'),
    c('C18', 'RES', 'Separación de medios de respaldo', 'Verificar que las copias se conserven en ubicaciones separadas.', 'DSS04', 'A.8.13', 'Se reportaron copias locales y en nube; política exige sitio alterno', 'IT-PO-02 3.2.1 + información proporcionada', 'Documento + declaración', 'Sustentado', 'Alta', 'H02', 'Revisar cifrado, retención y aislamiento', 'Diseño y operación referida'),
    c('C19', 'RES', 'Validación de restauración', 'Verificar que las copias se prueben periódicamente mediante restauración.', 'DSS04', 'A.8.13, A.5.30', 'Política exige validación periódica; no se aportó acta de restauración', 'IT-PO-02 3.2.1.5', 'Documento indirecto', 'Parcial', 'Alta', 'H02', 'Obtener resultado de restauración más reciente', 'Control prescrito, ejecución no probada'),
    c('C20', 'RES', 'Simulacros de recuperación y continuidad', 'Verificar la realización de simulacros de recuperación y continuidad.', 'DSS04', 'A.5.29, A.5.30', 'IT-M-01 solicita simulacro anual; no se aportó reporte', 'IT-M-01 apartado 2.9 + IT-PO-06', 'Documento indirecto', 'Parcial', 'Alta', 'H03', 'Solicitar evidencia del último simulacro', 'Control prescrito, ejecución no probada'),
    c('C21', 'SOP', 'Mesa de ayuda Freshservice', 'Verificar que las solicitudes e incidentes se registren en una herramienta formal.', 'DSS02', 'A.5.24, A.6.8', 'Manual IT-M-05 contempla portal, correo y móvil; confirmado uso por correo', 'IT-M-05 + información proporcionada', 'Documento + declaración', 'Sustentado', 'Media', '', 'Consultar muestra de tickets anonimizados', 'Sistema identificado y canal explicado'),
    c('C22', 'SOP', 'Tiempo objetivo de soporte', 'Comprobar que exista un tiempo objetivo formal de respuesta.', 'APO09, DSS02', 'A.5.37', 'IT-M-01 establece respuesta hasta un día laborable', 'IT-M-01 apartado 2.8', 'Documento', 'Sustentado', 'Media', 'H06', 'Comparar tickets vs tiempo objetivo', 'Criterio formal, desempeño sin medir'),
    c('C23', 'SOP', 'Inventario y entrega de activos ITMA', 'Verificar que la asignación de equipos quede registrada en el inventario.', 'BAI09', 'A.5.9, A.5.10', 'IT-PO-10 describe actas automáticas ITMA; uso confirmado', 'IT-PO-10 3.5 + información proporcionada', 'Documento + declaración', 'Sustentado', 'Media', '', 'Solicitar exportación anonimizada ITMA', 'Diseño y práctica informada'),
    c('C24', 'SOP', 'Indicadores reales de soporte', 'Verificar la medición de SLA, tiempos y volumen de tickets.', 'APO09, MEA01', 'Cláusula 9.1', 'No se entregó reporte de SLA, tiempos y volumen de tickets', 'Sin reporte operativo recibido', 'No aportado', 'Sin soporte suficiente', 'Media', 'H06', 'Exportar indicadores mensuales de Freshservice', 'Sin soporte aportado; no implica inexistencia')
  ];

  /* ---------- Hallazgos / observaciones (hoja 02_HALLAZGOS) ---------- */
  const f = (code, title, area, priority, condition, criteria, risk, consequence, recommendation, owner, classification, controls, evidence) => ({
    code, title, area, type: 'Observación preliminar', classification, criteria, condition, evidence,
    cause: 'No determinada: el alcance (revisión documental y declaraciones) no permitió establecer causas.',
    risk, consequence, priority, recommendation, owner, status: 'Abierta', controls, updatedAt: REF_DATE
  });

  const FINDINGS = [
    f('H01', 'Arquitectura híbrida y migración', 'INF', 'Alta', 'Existe infraestructura corporativa, en planta y nube según declaración; no se facilitó topología ni inventario de servicios migrados.', 'Información proporcionada; IT-PO-06 sobre control de configuración', 'Riesgo de dependencias no identificadas y cambios insuficientemente trazados.', 'Dependencias no mapeadas.', 'Consolidar diagrama de servicios, propietarios, ubicaciones, RTO/RPO y bitácora de cambios.', 'Gerencia TI', 'Observación de información no aportada', ['C13', 'C14'], 'Declaración sobre servidores (07/12/2026); sin diagrama ni inventario de migración.'),
    f('H02', 'Restauración de respaldos', 'RES', 'Alta', 'Se informaron respaldos semanales locales y en nube, sin registro de ejecución ni evidencia de restauración en la muestra recibida.', 'IT-PO-02 secciones 3.2.1.2-3.2.1.5', 'Riesgo potencial de que una copia no sea recuperable cuando se necesite.', 'Recuperación no demostrada.', 'Realizar una restauración controlada, documentar tiempos, integridad y acciones.', 'Infraestructura TI', 'Ejecución no acreditada', ['C17', 'C18', 'C19'], 'IT-PO-02; declaración sobre respaldos semanales local/nube.'),
    f('H03', 'Continuidad y simulacros', 'RES', 'Alta', 'Se contemplan pruebas periódicas y simulacro anual; no se recibió acta o resultado de prueba.', 'IT-M-01 §2.9; IT-PO-06 disponibilidad y continuidad', 'Incertidumbre sobre capacidad real de recuperación y continuidad.', 'Respuesta a interrupciones sin evidencia examinada.', 'Actualizar BCP/DRP y realizar un ejercicio con responsables y plan de mejora.', 'Gerencia TI / Operaciones', 'Ejecución no acreditada', ['C20'], 'IT-M-01 §2.9; IT-PO-06.'),
    f('H04', 'Privilegios y auditoría SAP', 'APL', 'Alta', 'Se conoce SAP B1 y su administración interna, pero no se recibió matriz de roles ni registros de revisión de accesos.', 'IT-M-08; IT-PO-04', 'No se pudo evaluar segregación de funciones ni trazabilidad operativa.', 'No puede valorarse segregación efectiva.', 'Exportar perfiles y revisión de usuarios, aprobar accesos críticos y muestrear cambios.', 'Administrador SAP / TI', 'Limitación de evidencia', ['C10', 'C11'], 'IT-M-08 (manual de usuario SAP); IT-PO-04.'),
    f('H05', 'Cobertura de MFA', 'SEG', 'Media', 'Hay procedimiento de Microsoft Authenticator, pero no se cuenta con reporte de aplicación efectiva por usuario o servicio.', 'Manual de Configuracion de Outlook 365', 'Imposibilidad de confirmar cobertura y excepciones de autenticación fuerte.', 'Excepciones de acceso no identificadas en la revisión.', 'Obtener reporte MFA anonimizado, atender excepciones y documentar exigencia.', 'TI / Seguridad', 'Limitación de evidencia', ['C07'], 'Manual de Configuracion de Outlook 365 (Microsoft Authenticator).'),
    f('H06', 'Métricas de Freshservice', 'SOP', 'Media', 'El sistema de tickets está documentado, pero no se recibió extracción de tiempos de atención y cierre.', 'IT-M-05; IT-M-01 §2.8', 'No es posible contrastar los SLA establecidos con el servicio prestado.', 'Rendimiento de soporte sin medición auditada.', 'Exportar 30-90 días de tickets y medir oportunidad, resolución y reincidencia.', 'Mesa de ayuda TI', 'Limitación de evidencia', ['C22', 'C24'], 'IT-M-05; IT-M-01 §2.8.'),
    f('H07', 'Protección de sala de servidores', 'INF', 'Media', 'Se informó acceso restringido y CCTV; no se inspeccionaron UPS, climatización, fuego, visitas y controles de acceso.', 'Información proporcionada; IT-PO-02 §5', 'Protecciones reportadas sin validación de cobertura técnica y ambiental.', 'Alcance físico incompleto.', 'Levantar checklist físico con registros de mantenimiento, accesos e inspección.', 'Infraestructura / Seguridad física', 'Verificación física no realizada', ['C15', 'C16'], 'Declaración sobre acceso restringido y cámaras; IT-PO-02 §5.'),
    f('H08', 'Vigencia documental y cambios cloud', 'GOB', 'Media', 'Las versiones suministradas de varias políticas datan de 2020 a 2023 y el entorno tecnológico cambió tras la migración.', 'Portadas IT-PO-01 a IT-PO-10; información proporcionada', 'Posible desalineación de documentos con el entorno híbrido actual.', 'Posible desalineación documental.', 'Revisión formal y controlada por TI/SGC de los documentos impactados por migración.', 'Gerencia TI / SGC', 'Oportunidad de actualización', ['C04', 'C14'], 'Portadas de IT-PO-01 a IT-PO-10.')
  ];

  /* ---------- Riesgos (sección 12 del informe). Sin probabilidad/impacto numérico:
     el informe declara que no hay probabilidades verificadas. ---------- */
  const r = (code, title, description, consequence, priority, findings, controls, treatmentDesc) => ({
    code, title, description, consequence, priority, findings, controls,
    probability: null, impact: null, justification: '', rating: 'Pendiente de calificación',
    treatment: 'Mitigar', treatmentDesc, owner: '', status: 'Identificado', followUp: '', updatedAt: REF_DATE
  });

  const RISKS = [
    r('R01', 'Interrupción de conexión planta–corporativo–nube', 'Escenario potencial derivado de la arquitectura híbrida declarada y la ausencia de topología.', 'Pérdida de acceso a aplicaciones.', 'Alta', ['H01'], ['C13', 'C14'], 'Dependencias, enlace alterno y plan de comunicación.'),
    r('R02', 'Copia no recuperable al restaurar', 'No se aportó evidencia de restauración de los respaldos semanales informados.', 'Pérdida o retraso de recuperación.', 'Alta', ['H02'], ['C17', 'C18', 'C19'], 'Restauración de prueba y registro inmutable.'),
    r('R03', 'Capacidad de recuperación y continuidad no demostrada', 'El simulacro anual previsto no cuenta con acta examinada.', 'Respuesta a interrupciones sin evidencia examinada.', 'Alta', ['H03'], ['C20'], 'Actualizar BCP/DRP y ejecutar ejercicio con lecciones aprendidas.'),
    r('R04', 'Errores de segregación o privilegios excesivos en SAP', 'Sin matriz de roles ni logs de SAP Business One.', 'Acceso o modificación inapropiada.', 'Alta', ['H04'], ['C10', 'C11'], 'Matriz de roles, aprobaciones y logs.'),
    r('R05', 'Excepciones de MFA no identificadas', 'Procedimiento de Microsoft Authenticator sin reporte de cobertura.', 'Accesos con autenticación débil no detectados.', 'Media', ['H05'], ['C07'], 'Reporte de cobertura MFA y tratamiento de excepciones.'),
    r('R06', 'Sin seguimiento de resultados de soporte', 'No se recibieron métricas de Freshservice.', 'Demora e incidentes repetitivos.', 'Media', ['H06'], ['C22', 'C24'], 'Panel SLA de Freshservice y revisiones mensuales.'),
    r('R07', 'Protecciones físicas y ambientales sin validar', 'Acceso restringido y CCTV declarados; sin inspección.', 'Daño o acceso no autorizado a equipos críticos no detectado.', 'Media', ['H07'], ['C15', 'C16'], 'Inspección programada y actas de mantenimiento.'),
    r('R08', 'Cambios técnicos sin mapa actualizado', 'Documentación 2020–2023 frente a entorno migrado.', 'Aumento de riesgo de configuración.', 'Media', ['H08', 'H01'], ['C04', 'C14'], 'Control de versiones y CMDB híbrida.')
  ];

  /* ---------- Plan de acción (hoja 03_PLAN_ACCION) ---------- */
  const a = (code, finding, action, priority, owner, term, closure) => ({
    code, finding, action, priority, owner, term, closure,
    nature: 'Recomendación de verificación', status: 'Pendiente', comments: '', updatedAt: REF_DATE
  });

  const ACTIONS = [
    a('A01', 'H01', 'Consolidar diagrama de servicios, propietarios, ubicaciones, RTO/RPO y bitácora de cambios.', 'Alta', 'Gerencia TI', '0-30 días', 'Diagrama firmado + inventario nube / local'),
    a('A02', 'H02', 'Realizar una restauración controlada, documentar tiempos, integridad y acciones.', 'Alta', 'Infraestructura TI', '0-30 días', 'Acta de restauración y registros de backup'),
    a('A03', 'H03', 'Actualizar BCP/DRP y realizar un ejercicio con responsables y plan de mejora.', 'Alta', 'Gerencia TI / Operaciones', '0-60 días', 'Reporte simulacro + RTO/RPO revisados'),
    a('A04', 'H04', 'Exportar perfiles y revisión de usuarios, aprobar accesos críticos y muestrear cambios.', 'Alta', 'Administrador SAP / TI', '0-30 días', 'Matriz de accesos SAP y muestra de revisión'),
    a('A05', 'H05', 'Obtener reporte MFA anonimizado, atender excepciones y documentar exigencia.', 'Media', 'TI / Seguridad', '31-60 días', 'Reporte MFA y excepciones justificadas'),
    a('A06', 'H06', 'Exportar 30-90 días de tickets y medir oportunidad, resolución y reincidencia.', 'Media', 'Mesa de ayuda TI', '31-60 días', 'Informe KPI Freshservice 90 días'),
    a('A07', 'H07', 'Levantar checklist físico con registros de mantenimiento, accesos e inspección.', 'Media', 'Infraestructura / Seguridad física', '31-60 días', 'Checklist sala + bitácoras y mantenimiento'),
    a('A08', 'H08', 'Revisión formal y controlada por TI/SGC de los documentos impactados por migración.', 'Media', 'Gerencia TI / SGC', '61-90 días', 'Control de cambios documental aprobado')
  ];
  ACTIONS[7].nature = 'Recomendación de mejora';

  /* ---------- Evidencias (16 documentos + información complementaria) ---------- */
  const e = (code, name, docCode, type, description, controls, status) => ({
    code, name, docCode, version: 'No registrada', type, date: REF_DATE, description, controls,
    source: type.indexOf('declaración') >= 0 ? 'Información proporcionada por la empresa' : 'Documentación corporativa de Tecno Supplier',
    status
  });

  const EVIDENCE = [
    e('EV01', 'Manual de Políticas de Tecnología de la Información', 'IT-M-01', 'Manual corporativo', 'Estructura organizativa de TI, atribuciones, soporte (§2.8: respuesta hasta un día laborable) y contingencia (§2.9: simulacro anual).', ['C01', 'C20', 'C22'], 'Revisado (documental)'),
    e('EV02', 'Manual Sistema de Evaluación de Desempeño', 'IT-M-02', 'Manual de usuario', 'Describe inicio de sesión con credenciales de Active Directory.', ['C12'], 'Revisado (documental)'),
    e('EV03', 'Manual de VPN (Check Point)', 'IT-M-04', 'Manual de usuario', 'Guía de conexión VPN Check Point para acceso remoto asociado con SAP.', ['C08'], 'Revisado (documental)'),
    e('EV04', 'Manual de Freshservice – Sistema de Tickets / Helpdesk', 'IT-M-05', 'Manual de usuario', 'Creación de tickets por portal web, correo electrónico y aplicación móvil.', ['C21', 'C22'], 'Revisado (documental)'),
    e('EV05', 'Manual de usuario – Ingreso a SAP y módulo Ventas', 'IT-M-08', 'Manual de usuario', 'Acceso con cuenta suministrada por TI, cambio inicial de contraseña y registro de órdenes de venta.', ['C09', 'C10', 'C11'], 'Revisado (documental)'),
    e('EV06', 'Política IT-PO-01', 'IT-PO-01', 'Política corporativa', 'Política del marco IT-PO-01 a IT-PO-10 (título a confirmar en el expediente).', ['C01'], 'Revisado (documental)'),
    e('EV07', 'Política de seguridad informática', 'IT-PO-02', 'Política corporativa', 'Credenciales, uso de sistemas, respaldo y validación (3.2.1), protecciones del CPD (§5).', ['C02', 'C16', 'C18', 'C19'], 'Revisado (documental)'),
    e('EV08', 'Política de contraseñas', 'IT-PO-03', 'Política corporativa', 'Longitud mínima y recomendaciones de contraseñas.', ['C06'], 'Revisado (documental)'),
    e('EV09', 'Política de cuentas de usuario', 'IT-PO-04', 'Política corporativa', 'Formularios de alta (IT-F-05) y baja; responsabilidad de RR. HH.', ['C05'], 'Revisado (documental)'),
    e('EV10', 'Política IT-PO-05', 'IT-PO-05', 'Política corporativa', 'Política del marco IT-PO (título a confirmar en el expediente).', [], 'Revisado (documental)'),
    e('EV11', 'Política de servicios de TI y gestión de cambios', 'IT-PO-06', 'Política corporativa', 'Solicitud, autorización, pruebas y reversión de cambios; disponibilidad y continuidad.', ['C04', 'C20'], 'Revisado (documental)'),
    e('EV12', 'Política de registros de red / Internet', 'IT-PO-07', 'Política corporativa', 'Regula registros de uso de red e Internet.', [], 'Revisado (documental)'),
    e('EV13', 'Política de clasificación de la información', 'IT-PO-08', 'Política corporativa', 'Clasificación según sensibilidad y criticidad.', ['C03'], 'Revisado (documental)'),
    e('EV14', 'Política de uso de recursos tecnológicos', 'IT-PO-09', 'Política corporativa', 'Uso de recursos tecnológicos.', [], 'Revisado (documental)'),
    e('EV15', 'Política de asignación de equipos', 'IT-PO-10', 'Política corporativa', 'Actas de entrega IT-F-06 generadas desde ITMA (3.5).', ['C23'], 'Revisado (documental)'),
    e('EV16', 'Manual de Configuracion de Outlook 365 (Microsoft Authenticator)', 'Manual Outlook 365', 'Manual de usuario', 'Configuración de autenticación adicional con Microsoft Authenticator.', ['C07'], 'Revisado (documental)'),
    e('EV17', 'Información complementaria facilitada (07/12/2026)', 'INF-COMP', 'Información proporcionada (declaración)', 'Servidores corporativo/planta y nube, respaldos semanales local/nube, uso de Freshservice por correo, administración de SAP por TI, ITMA, acceso restringido y cámaras.', ['C09', 'C13', 'C15', 'C17', 'C18', 'C21', 'C23'], 'Declaración no verificada')
  ];

  /* ---------- Fichas de evaluación funcional y técnica (Módulo 4) ---------- */
  const s = (id, name, description, func, controls, documental, declarations, tests, risks, conclusion) =>
    ({ id, name, description, func, controls, documental, declarations, tests, risks, conclusion, updatedAt: REF_DATE });
  const NO_TEST = 'No se ejecutaron pruebas técnicas: no se dispuso de accesos administrativos ni registros originales de producción.';

  const SYSTEMS = [
    s('S01', 'SAP Business One', 'ERP de la organización con datos transaccionales de clientes, artículos, monedas y documentos de venta.', 'Soporte de procesos comerciales (módulo Ventas–Clientes, órdenes de venta).', ['C09', 'C10', 'C11'], 'IT-M-08: acceso con cuenta suministrada por TI, cambio inicial de contraseña y flujo de órdenes de venta.', 'La administración funcional corresponde a TI de Tecno Supplier.', NO_TEST + ' Pruebas definidas: cruce de perfiles con funciones, bajas de excolaboradores, muestreo de órdenes y revisión de eventos.', 'Privilegios excesivos o segregación inadecuada (R04); falta de trazabilidad.', 'Sistema y procedimiento identificados. No se concluye sobre integridad de tablas, segregación efectiva ni calidad de los registros de auditoría (H04).'),
    s('S02', 'Bases de datos y administración', 'Repositorios de datos que soportan SAP B1 y sistemas complementarios.', 'Almacenamiento y consistencia de la información transaccional.', ['C09', 'C11'], 'Los manuales describen la captura y el procesamiento de órdenes; no se recibieron diagramas entidad-relación, configuraciones de motores ni reportes de integridad.', 'Ninguna específica sobre motores o administración de bases de datos.', NO_TEST + ' El examen fue funcional y documental.', 'Integridad y disponibilidad de datos no verificadas.', 'Examen limitado al nivel funcional; la prueba transaccional queda fuera del alcance ejecutado.'),
    s('S03', 'Active Directory y usuarios', 'Directorio corporativo para identidades y autenticación.', 'Gestión centralizada de cuentas y credenciales.', ['C05', 'C06', 'C12'], 'IT-M-02 muestra autenticación con credenciales de AD; IT-PO-04 (altas y bajas) e IT-PO-03 (contraseñas).', '—', NO_TEST + ' Sin exportación de AD.', 'Cuentas sin baja oportuna o privilegios no revisados.', 'Diseño documentado. Recomendación: revisar cuentas, privilegios y bajas sobre una exportación anonimizada.'),
    s('S04', 'VPN y acceso remoto', 'Acceso remoto mediante VPN Check Point, complementado con Microsoft Authenticator.', 'Conexión remota a recursos corporativos, incluido SAP.', ['C07', 'C08'], 'IT-M-04: guía de conexión VPN Check Point. Manual de Outlook 365: configuración de Microsoft Authenticator.', '—', NO_TEST + ' Sin registros de sesiones ni reporte de cobertura MFA.', 'Excepciones de MFA no identificadas (R05).', 'Procedimiento documentado; cobertura y registros no probados (H05).'),
    s('S05', 'Infraestructura corporativa', 'Servidor principal ubicado en el edificio corporativo.', 'Alojamiento de servicios y aplicaciones internas.', ['C13', 'C15', 'C16'], 'IT-M-01 y políticas corporativas de seguridad (IT-PO-02 §5: UPS, extinción y aire).', 'Servidor principal en edificio corporativo; acceso restringido y cámaras.', NO_TEST + ' Sin topología ni inspección física.', 'Dependencias no mapeadas (R01); protecciones ambientales sin validar (R07).', 'Arquitectura informada, no verificada (H01, H07).'),
    s('S06', 'Servidores en planta', 'Servidor ubicado en la planta de producción.', 'Soporte de operaciones locales de planta.', ['C13', 'C15'], 'Sin documento específico de la infraestructura de planta.', 'Existe otro servidor en planta.', NO_TEST, 'Interconexión, recuperación, redundancia y seguridad física (R01, R07).', 'Situación operativa declarada; requiere diagrama e inspección.'),
    s('S07', 'Servicios en nube', 'Sistemas recientemente migrados a servicios en la nube.', 'Alojamiento de cargas migradas con responsabilidad compartida con terceros.', ['C13', 'C14', 'C04'], 'No se proporcionó inventario de migración ni diagrama actualizado. IT-PO-06 regula cambios.', 'Se informó migración de sistemas a la nube.', NO_TEST, 'Cambios sin mapa actualizado (R08); dependencias no identificadas (R01).', 'Sin soporte específico del inventario de cargas (C14). No implica inexistencia (H01, H08).'),
    s('S08', 'Equipos e inventario ITMA', 'Sistema de inventario y asignación de equipos.', 'Custodia de activos, actas de entrega IT-F-06.', ['C23'], 'IT-PO-10 §3.5: actas de entrega generadas automáticamente en ITMA.', 'El inventario se mantiene actualizado en ITMA.', NO_TEST + ' Sin exportación del inventario ni conciliación física.', 'Diferencias entre inventario y equipos físicos no detectadas.', 'Diseño y práctica informada. Recomendación: conciliar inventario con una muestra física.'),
    s('S09', 'Freshservice', 'Mesa de ayuda corporativa (Sistema de Tickets / Helpdesk).', 'Registro de solicitudes e incidentes por portal, correo y aplicación móvil.', ['C21', 'C22', 'C24'], 'IT-M-05: canales de creación de tickets. IT-M-01 §2.8: respuesta hasta un día laborable.', 'Los colaboradores utilizan principalmente el correo corporativo.', NO_TEST + ' Sin exportación de tickets.', 'Sin seguimiento de resultados de soporte (R06).', 'Procedimiento existente; el cumplimiento de SLA no se pudo medir (H06).'),
    s('S10', 'Respaldo y recuperación', 'Copias de seguridad automáticas con almacenamiento local y en nube.', 'Protección y recuperación de la información.', ['C17', 'C18', 'C19', 'C20'], 'IT-PO-02 3.2.1 (respaldo y validación); IT-M-01 §2.9 (contingencia y simulacro anual).', 'Copias automáticas semanales, almacenadas local y en nube.', NO_TEST + ' Sin logs de respaldo ni prueba de restauración.', 'Copia no recuperable (R02); continuidad no demostrada (R03).', 'Periodicidad y ubicación informadas. Acción de validación prioritaria, no afirmación de que las copias fallan (H02, H03).'),
    s('S11', 'Procesamiento de información', 'Procesos de captura y procesamiento de órdenes y solicitudes.', 'Ejecución de transacciones comerciales y de soporte.', ['C09', 'C21'], 'IT-M-08 (flujo de órdenes) e IT-M-05 (tickets).', '—', NO_TEST + ' No se recibieron indicadores de errores, reprocesos ni disponibilidad.', 'Eficiencia operativa no medida.', 'Secuencia funcional examinada; la eficiencia real requiere indicadores no recibidos.'),
    s('S12', 'Trazabilidad de operaciones', 'Registros de actividad de usuarios y sistemas.', 'Reconstrucción de operaciones (usuario, fecha, acción).', ['C11', 'C21'], 'IT-PO-07 regula registros de red/Internet; IT-M-05 permite identificar el canal de soporte.', '—', NO_TEST + ' No se revisaron logs de SAP.', 'Operaciones no rastreables (R04).', 'Sustento parcial: se requiere revisar logs reales de SAP (H04).')
  ];

  /* ---------- Planificación (Módulo 2) ---------- */
  const PLANNING = {
    org: [
      ['Organización', 'Tecno Supplier S.A. de C.V.'],
      ['Ubicación', 'San Pedro Sula, Honduras'],
      ['Unidad auditada', 'Departamento de Tecnología de la Información'],
      ['Tipo de examen', 'Auditoría informática integral (proyecto académico)'],
      ['Fecha de corte', '7 de diciembre de 2026'],
      ['Marcos de referencia', 'COBIT 2019 · ISO/IEC 27001:2022 (orientativos)']
    ],
    context: 'Tecno Supplier opera procesos empresariales apoyados por servicios y aplicaciones tecnológicas. El área de TI administra los recursos informáticos, la asistencia a usuarios, la asignación de equipos, las cuentas de acceso, las aplicaciones y parte de la infraestructura. Las áreas administrativas y operativas dependen de la continuidad de los sistemas, principalmente de SAP Business One y los servicios asociados.',
    objective: 'Evaluar el diseño documentado de los controles y la situación tecnológica descrita de Tecno Supplier, utilizando COBIT 2019 e ISO/IEC 27001:2022 como marcos orientativos, para identificar prioridades de control y emitir un dictamen sustentado en el alcance real de las evidencias.',
    specific: [
      'Examinar la estructura organizativa de TI, responsabilidades y procesos críticos de servicio, incidentes, cuentas, cambios y activos.',
      'Evaluar técnicamente, mediante manuales e información proporcionada, los sistemas, las bases de datos a nivel funcional, la infraestructura, el procesamiento y la continuidad.',
      'Relacionar los controles identificados con objetivos de gestión COBIT y con controles del Anexo A de ISO/IEC 27001:2022.',
      'Clasificar las observaciones, valorar escenarios de riesgo y establecer un programa de tratamiento con responsables y medios de verificación.',
      'Documentar resultados en una matriz electrónica reproducible y generar el dictamen final.'
    ],
    scope: 'Departamento de TI; políticas y procedimientos corporativos; accesos y administración de usuarios; SAP B1; directorio corporativo; soporte Freshservice; inventario ITMA; servidores locales y en nube; copias de seguridad; continuidad; seguridad lógica y física. Universo: 24 controles representativos en seis áreas, por selección dirigida (no muestra estadística). Corte: 7 de diciembre de 2026.',
    methodology: [
      'Definición de objetivos y criterios (COBIT 2019, ISO/IEC 27001:2022).',
      'Revisión de 16 documentos corporativos y de la información complementaria proporcionada.',
      'Registro de los 24 controles en la matriz de evaluación.',
      'Clasificación del sustento: 2 puntos (sustentado), 1 (parcial/indirecto/declarativo), 0 (sin soporte específico).',
      'Identificación de observaciones y escenarios de riesgo potencial.',
      'Plan de tratamiento con responsables propuestos y evidencias de cierre.',
      'Emisión de dictamen de alcance documental y declarativo.'
    ],
    criteria: [
      'COBIT 2019 – objetivos de gobierno y gestión (ISACA, 2018).',
      'ISO/IEC 27001:2022 – Anexo A, correspondencia orientativa.',
      'Normativa interna: IT-M-01, IT-PO-01 a IT-PO-10, IT-M-02, IT-M-04, IT-M-05, IT-M-08.'
    ],
    systems: ['SAP Business One', 'Active Directory', 'VPN Check Point', 'Microsoft Authenticator', 'Freshservice', 'ITMA', 'Servidor en edificio corporativo', 'Servidor en planta', 'Servicios migrados a la nube', 'Respaldos local y nube'],
    processes: ['Gobierno y políticas de TI', 'Gestión de cuentas y accesos', 'Gestión de cambios', 'Soporte técnico e incidentes', 'Gestión de activos', 'Respaldo y continuidad', 'Seguridad lógica y física', 'Procesamiento de órdenes en SAP'],
    sources: ['Documentación corporativa (16 documentos): IT-M-01, IT-M-02, IT-M-04, IT-M-05, IT-M-08, IT-PO-01 a IT-PO-10, Manual de Configuracion de Outlook 365.', 'Información complementaria proporcionada por la empresa (declaraciones, 07/12/2026).', 'No se realizaron entrevistas formales con TI ni pruebas independientes.'],
    limitations: 'No se dispuso de accesos administrativos de producción ni de registros originales para ejecutar pruebas de restauración, inspección física, análisis de configuraciones, análisis de vulnerabilidades de red, revisión de logs SAP ni muestreo de tickets. La revisión se clasifica como documental, descriptiva y de riesgos potenciales; no constituye certificación ISO ni auditoría técnica independiente.'
  };

  /* ---------- Dictamen (Módulo 9) ---------- */
  const OPINION = {
    title: 'Dictamen final de auditoría informática',
    opinionType: 'Marco documental identificado; opinión de alcance limitado con salvedades de verificación operativa',
    objective: 'Emitir un juicio académico sobre el diseño de políticas y controles descritos para el Departamento de TI de Tecno Supplier y sobre las condiciones tecnológicas comunicadas, con corte al 7 de diciembre de 2026.',
    scope: PLANNING.scope,
    methodology: 'Revisión documental de 16 documentos corporativos e información complementaria proporcionada; registro de 24 controles en la matriz; clasificación del sustento (2/1/0 puntos); identificación de observaciones, escenarios de riesgo y plan de tratamiento. No se realizaron entrevistas formales con TI ni pruebas independientes de eficacia operativa.',
    strengths: 'Marco formal de gobierno y control documentado: Manual General IT-M-01 y políticas IT-PO-01 a IT-PO-10 (seguridad, contraseñas, cuentas, clasificación de información, cambios, asignación de equipos). Procedimientos documentados para mesa de ayuda (Freshservice, IT-M-05), acceso remoto (VPN Check Point), autenticación adicional (Microsoft Authenticator), inventario (ITMA) y uso de SAP Business One. Las áreas de Gobierno y Seguridad lógica presentan el mayor sustento documental.',
    limitations: PLANNING.limitations,
    opinion: 'Sobre la base de los manuales y políticas corporativas examinados y la información proporcionada, se identifica una estructura formal de gestión de TI con controles documentados para soporte, administración de accesos, seguridad, activos y continuidad. La información respalda la existencia de un marco organizativo y procedimental relevante para el gobierno y la seguridad de TI.\n\nSALVEDAD DE ALCANCE. No se obtuvo evidencia de operación suficiente para emitir opinión razonable sobre la eficacia de controles en producción, recuperación efectiva de respaldos, integridad de transacciones, segregación de funciones SAP, niveles de servicio reales y protecciones ambientales de los servidores. El índice de sustento se limita al soporte documental/declarativo de la revisión y no representa cumplimiento de COBIT o ISO/IEC 27001.',
    conclusions: 'El panorama de control documentado es positivo como base de gobierno, pero la emisión de una conclusión integral sobre eficacia técnica está condicionada a pruebas adicionales. Se recomienda ejecutar el plan de ocho acciones y convertir las observaciones de esta auditoría en verificaciones con responsables y evidencias de cierre.',
    auditor: 'Equipo auditor – Proyecto final de Auditoría Informática',
    place: 'San Pedro Sula, Honduras',
    date: REF_DATE
  };

  /* ---------- Seguimiento: datos derivados de cada recomendación ---------- */
  function addDays(iso, days) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    if (!m) return '';
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + days));
    return d.toISOString().slice(0, 10);
  }

  /* Fecha de compromiso propuesta = corte de la auditoría + límite superior del plazo sugerido */
  function dueFromTerm(term, ref) {
    const m = /(\d+)\s*[-–]\s*(\d+)\s*d/.exec(term || '');
    return m ? addDays(ref || REF_DATE, parseInt(m[2], 10)) : '';
  }

  /* Norma que respalda la recomendación, a partir de los controles de la observación */
  function buildNorm(codes, controls) {
    const cobit = [], iso = [];
    (codes || []).forEach((k) => {
      const ctl = (controls || []).find((x) => x.code === k);
      if (!ctl) return;
      String(ctl.cobit || '').split(/[,;]+/).map((x) => x.trim()).filter(Boolean).forEach((x) => { if (cobit.indexOf(x) < 0) cobit.push(x); });
      String(ctl.iso || '').split(/[,;]+/).map((x) => x.trim()).filter(Boolean).forEach((x) => { if (iso.indexOf(x) < 0) iso.push(x); });
    });
    const parts = [];
    if (cobit.length) parts.push('COBIT 2019: ' + cobit.join(', '));
    if (iso.length) parts.push('ISO/IEC 27001:2022: ' + iso.join(', '));
    return parts.join(' · ');
  }

  /* Completa los campos de seguimiento sin sobrescribir los existentes */
  function enrichAction(act, findings, controls) {
    const fnd = (findings || []).find((x) => x.code === act.finding);
    const def = (k, v) => { if (act[k] === undefined || act[k] === null) act[k] = v; };
    def('why', fnd ? fnd.risk : '');
    def('norm', buildNorm(fnd ? fnd.controls : [], controls));
    def('dueDate', dueFromTerm(act.term, REF_DATE));
    ['verifier', 'implementedBy', 'implementedAt', 'evidenceRef', 'evidenceDesc', 'evidenceCode', 'verifiedBy', 'closedAt',
      'verificationNote', 'rejectionReason', 'naJustification', 'comments', 'closure', 'term'].forEach((k) => def(k, ''));
    def('nature', 'Recomendación de mejora');
    if (!Array.isArray(act.history)) act.history = [];
    if (!act.original) {
      act.original = { action: act.action, priority: act.priority, owner: act.owner, term: act.term, finding: act.finding, closure: act.closure, source: 'Matriz Excel · hoja 03_PLAN_ACCION (corte 07/12/2026)' };
    }
    return act;
  }

  function createInitialState() {
    const clone = (x) => JSON.parse(JSON.stringify(x));
    return {
      meta: {
        schema: 'tecno-audit/2',
        app: 'TECNO AUDIT',
        dataOrigin: 'TecnoSupplier_Matriz_Rubrica_Integrada.xlsx + Informe Final Unificado (corte 07/12/2026)',
        createdAt: new Date().toISOString(),
        lastSaved: null
      },
      project: {
        name: 'Auditoría Informática Integral',
        organization: 'Tecno Supplier S.A. de C.V.',
        evaluationDate: REF_DATE,
        frameworks: 'COBIT 2019 · ISO/IEC 27001:2022'
      },
      controls: clone(CONTROLS),
      findings: clone(FINDINGS),
      risks: clone(RISKS),
      actions: clone(ACTIONS).map((x) => {
        const e = enrichAction(x, FINDINGS, CONTROLS);
        e.history = [{ at: REF_DATE + 'T00:00:00', event: 'Recomendación emitida', status: 'Pendiente', by: 'Equipo auditor', note: 'Plan de acción de la auditoría informática (corte 07/12/2026).' }];
        return e;
      }),
      evidence: clone(EVIDENCE),
      systems: clone(SYSTEMS),
      opinion: clone(OPINION)
    };
  }

  window.TA_DATA = {
    REF_DATE, AREAS, RESULTS, SUPPORT_TYPES, PRIORITIES, FINDING_TYPES, FINDING_STATUS,
    ACTION_STATUS, ACTION_NATURE, RISK_TREATMENT, RISK_STATUS, RISK_RATING,
    EVIDENCE_TYPES, EVIDENCE_STATUS, COBIT, ISO, ISO_TOPICS, PLANNING, createInitialState,
    enrichAction, buildNorm, dueFromTerm, addDays
  };
})();
