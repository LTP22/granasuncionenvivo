// Reportes publicados sobre la crecida. Cada uno lleva su fuente y su fecha.
// Estado: i = inundado o evacuado, c = puente, calle o paso cerrado, r = en riesgo
const U={abc19:'https://www.abc.com.py/clima/2026/12/19/rio-paraguay-supero-hoy-los-8-metros-de-altura-en-asuncion-y-llega-al-nivel-de-desastre/',hoy15:'https://www.hoy.com.py/nacionales/2026/12/15/asuncion-rio-superaria-los-8-m-a-fin-de-mes-y-suman-35500-desplazados',npy:'https://www.npy.com.py/noticias/nacionales/entre-el-agua-y-la-incertidumbre-mas-de-1-000-familias-abandonan-sus-hogares-en-el-barrio-santa-ana',uh19:'https://www.ultimahora.com/video-el-nino-golpea-a-gancheros-de-cateura-y-la-comuna-da-maxima-prioridad-a-pileta-de-lixiviados',abc15:'https://www.abc.com.py/nacionales/2026/12/15/daminificados-por-crecidas-cierran-la-costanera-de-asuncion-para-exigir-asistencia/',hoy14:'https://www.hoy.com.py/nacionales/2026/12/14/nuevas-oficinas-de-gobierno-afectadas-por-la-crecida-del-rio-paraguay',mun17:'https://www.asuncion.gov.py/dggrrd/soledad-nunez-advierte-que-si-el-rio-paraguay-supera-los-9-metros-la-inundacion-alcanzara-a-barrios-catastrados-de-asuncion',ln18:'https://www.lanacion.com.py/pais/2026/12/18/crecida-del-rio-paraguay-inunda-comedores-y-pescaderias-en-remanso-y-deja-a-familias-sin-asistencia/',ln05:'https://www.lanacion.com.py/pais/2026/12/05/mariano-roque-alonso-asiste-a-30-familias-afectadas-por-la-crecida-del-rio-paraguay/',hoy18:'https://www.hoy.com.py/nacionales/2026/12/18/piquete-cue-bajo-agua-familias-se-refugian-en-las-escuelas',lit:'https://www.ellitoral.com/internacionales/rioparaguay-asuncion-desastre-crecida-sanantonio-arroyoguasu-puentes-precipitaciones-elnino-direcciondemeteorologiaehidrologia-tormentas-rioparana_0_p9oJn1QXzu.html',nac:'https://elnacional.com.py/nacionales/nanawa-quedo-practicamente-agua-evacuaron-95-poblacion-reclaman-ayuda-urgente-n116924',abc16:'https://www.abc.com.py/nacionales/2026/12/16/crecida-del-rio-paraguay-suman-31000-las-familias-afectadas/',rc12:'https://radiocataratas.com/2026/12/12/crecida-record-del-paraguay-mas-de-4-300-familias-evacuadas-y-la-planicie-del-puente-bajo-el-agua/',avz:'https://www.tiktok.com/@radioavizor106/video/7719932766619684117',abc20:'https://www.abc.com.py/nacionales/2026/12/20/rio-paraguay-alcanza-la-costanera-norte-y-analizan-reevacuar-a-familias/',uh20:'https://www.ultimahora.com/crecida-del-rio-paraguay-municipalidad-de-asuncion-no-descarta-cerrar-general-santos-y-costanera-norte',falcon:'https://www.abc.com.py/economia/2026/12/20/cierran-temporalmente-el-paso-fronterizo-puerto-falcon-clorinda-por-inundaciones/',hoy16:'https://www.hoy.com.py/nacionales/2026/12/16/cierran-avenida-frente-a-las-oficinas-de-gobierno-ante-avance-de-la-crecida',adn:'https://www.adndigital.com.py/la-crecida-inundo-el-paseo-costero-de-san-antonio-y-forzo-su-cierre/'};
export const LUGARES=[
['Costanera Norte y General Santos','Asunción',-25.27060,-57.61290,'i','Acceso anegado. El agua también llegó a casas precarias del refugio de la fracción A3, frente a las “casitas de colores”. El municipio analiza cerrar la zona y mudar a esas familias.','ABC Color, 20/12',U.abc20],
['Costanera Norte y Montevideo','Asunción',-25.27650,-57.63880,'i','Acceso anegado.','ABC Color, 20/12',U.abc20],
['Costanera Norte, al pie del puente Héroes del Chaco','Asunción',-25.24480,-57.59330,'i','Casas anegadas y agua sobre la Costanera. La Policía corta el paso desde la avenida Artigas.','ABC Color, 20/12',U.abc20],
['Bañado Sur','Asunción',-25.3112,-57.6655,'i','3.667 familias desplazadas, la mayor cantidad de la ciudad.','Municipalidad, en Hoy, 15/12',U.hoy15],
['Bañado Norte','Asunción',-25.2395,-57.5835,'i','2.653 familias desplazadas.','Municipalidad, en Hoy, 15/12',U.hoy15],
['Chacarita','Asunción',-25.2785,-57.6290,'i','375 familias desplazadas.','Municipalidad, en Hoy, 15/12',U.hoy15],
['Santa Ana','Asunción',-25.3184,-57.6523,'i','Más de 1.000 familias dejaron sus casas, según los vecinos. Evacúan en botes y faltaba luz.','NPY, 17/12',U.npy],
['Cateura','Asunción',-25.3262,-57.6480,'i','Viviendas de gancheros inundadas: unas 200 familias, según ellas mismas. Hay refuerzos en la pileta de lixiviados del vertedero.','Última Hora, 19/12',U.uh19],
['Banco San Miguel','Asunción',-25.2593,-57.6118,'i','Unas 350 familias afectadas, según un vecino. Reclaman a la ANDE por el servicio eléctrico.','ABC Color, 15/12',U.abc15],
['Sajonia, ribera','Asunción',-25.2935,-57.6672,'i','ABC publicó el 19/12 fotos del barrio bajo agua. Si el río pasa los 9 m, el municipio prevé que entre más adentro.','ABC Color, 19/12',U.abc19],
['Avenida Stella Maris','Asunción',-25.2762,-57.6440,'c','Cerrada por el agua entre Díaz Pefaur y Don Bosco, frente a las Oficinas de Gobierno y la Loma San Jerónimo.','Municipalidad, en Hoy, 16/12',U.hoy16],
['Tacumbú','Asunción',-25.2997,-57.6559,'r','En riesgo si el río supera los 9 m, según la intendenta.','Municipalidad, 17/12',U.mun17],
['Remanso','Mariano Roque Alonso',-25.1868,-57.5487,'i','Comedores y pescaderías bajo agua; familias y trabajadores pasaron a zonas altas.','La Nación, 18/12',U.ln18],
['Caacupemí','Mariano Roque Alonso',-25.2241,-57.5672,'i','30 familias afectadas al inicio de la crecida.','Municipio, en La Nación, 5/12',U.ln05],
['Piquete Cué','Limpio',-25.1130,-57.4835,'i','Unas 250 familias afectadas. De las 11 escuelas habilitadas en la ciudad, 9 funcionan como refugio.','Hoy, 18/12',U.hoy18],
['Puente del arroyo Guasú','San Antonio',-25.40496,-57.57193,'c','Cerrado, sobre la avenida San Antonio. Desvío por Las Garzas, Río Jejuí, De los Eucaliptos y Central.','Municipio, en El Litoral, 19/12',U.lit],
['Puente Tres Fronteras','San Antonio y Ñemby',-25.39423,-57.56361,'c','Cerrado.','Municipio, en El Litoral, 19/12',U.lit],
['Paseo Costero','San Antonio',-25.41217,-57.58086,'i','Completamente inundado y cerrado al público.','ADN Digital, 20/12',U.adn],
['Paso Puerto Falcón–Clorinda','Presidente Hayes',-25.26120,-57.71900,'c','Cerrado desde las 0 h del lunes 21/12: se inundó el control del lado paraguayo. Para ir a la Argentina recomiendan Encarnación–Posadas.','ABC Color, 20/12',U.falcon],
['Nanawa','Presidente Hayes',-25.2763,-57.7104,'i','95 % de la población evacuada y más de 1.000 familias fuera de sus casas. Se inundó hasta el polideportivo que servía de refugio.','Intendente, en El Nacional, 18/12',U.nac],
['Chaco’i','Presidente Hayes',-25.2475,-57.6473,'i','Inundado, según fotos del 16/12.','ABC Color, 16/12',U.abc16],
['Planicie del puente Héroes del Chaco','Nueva Asunción',-25.2225,-57.6120,'i','El terreno bajo el puente está cubierto de agua. La nota no dice que el puente esté cerrado.','Radio Cataratas, 12/12',U.rc12],
['Costanera Sur','Asunción',-25.3290,-57.6622,'i','Un video desde un helicóptero muestra agua a los dos lados de la Costanera Sur, cerca del Cerro Lambaré.','Radio Avizor, 16/12',U.avz]];

// Lo más importante del último día: texto, medio y enlace
export const NOVEDADES={fecha:'20/12',lista:[
['El río subió 19 cm y llegó a 8,26 m. En Concepción marcó 9,04, 36 cm más que el sábado.','ABC Color','https://www.abc.com.py/nacionales/2026/12/20/crecida-sigue-imparable-estos-son-niveles-del-rio-paraguay-a-lo-largo-del-pais/'],
['El agua alcanzó la Costanera Norte: están anegados los accesos por General Santos, por Montevideo y junto al puente Héroes del Chaco.','ABC Color',U.abc20],
['El municipio calcula que el río pasará los 9 m y podría llegar a 9,5. Analiza mudar refugios que quedarían bajo agua.','ABC Color',U.abc20],
['No se descarta cerrar General Santos en la zona de la Costanera Norte.','Última Hora',U.uh20],
['El paso Puerto Falcón–Clorinda cierra desde las 0 h del lunes 21/12.','ABC Color',U.falcon]]};

// Refugios del Portal Municipal de Emergencia, al 19/12: nombre|familias|latitud|longitud|aviso, si hay
export const REF=`Cañadón Chaqueño|0|-25.24888|-57.59164
Ex Copaco|1100|-25.24496|-57.58047
Autocine|200|-25.27441|-57.61626
Benito Roggio|300|-25.24904|-57.59169|Está entre los que podrían quedar bajo agua si el río sigue subiendo, según el municipio (ABC Color, 20/12).
Cancha Siembra|242|-25.32479|-57.64122|Está entre los que podrían quedar bajo agua si el río sigue subiendo, según el municipio (ABC Color, 20/12).
Albergue Primero de Marzo|15|-25.33701|-57.63327
RC4 - Zeballos Cué|262|-25.23971|-57.55678
RI 2 de Mayo (RI14)|1100|-25.30261|-57.66002
Plaza 37|12|-25.31634|-57.64995
Maracaná, detrás de la FOPE|46|-25.3139|-57.65274
Valois Rivarola|55|-25.23382|-57.57517
Valois Rivarola, vereda|8|-25.23337|-57.57569
Vy'a Renda (24 y Caballero)|57|-25.30739|-57.64724
Parque Lineal|410|-25.26016|-57.60945
CEBINFA - Urbana|45|-25.27842|-57.62293
Refugio Charlotte|80|-25.29281|-57.65458
Placita Cerro Guy|27|-25.3392|-57.63956
Cancha Cerro Guy|82|-25.34134|-57.63914
Albergue MAPA, propiedad ANDE|65|-25.29674|-57.66397
Refugio San Isidro|170|-25.32061|-57.63718
Centro Concepcionero|99|-25.33726|-57.63779
Plaza Japón|165|-25.31997|-57.63169
Plaza Expopar|144|-25.32104|-57.63145
Albergue Lombardo 290 (cerrito)|75|-25.25603|-57.59505
Casita de colores|490|-25.27163|-57.61237|El agua ya entró en algunas casas y el municipio analiza mudar a las familias (ABC Color, 20/12).
Club Pablo Rojas|380|-25.31913|-57.63633
Club Silvio Pettirossi|193|-25.3197|-57.63669
Calle Iglesia San Pedro y San Pablo|63|-25.32107|-57.6365
Calle Sargento Benítez|21|-25.24982|-57.59482
GAS Corona 1|85|-25.26037|-57.58981
GAS Corona 2|31|-25.26054|-57.58823
Costado de ESSAP (San Francisco Viejo)|25|-25.23403|-57.57564
Capilla Virgen de la Merced|64|-25.33732|-57.64033
Cervepar Aso|76|-25.33922|-57.63681
Artigas y Perú|50|-25.27954|-57.61623
Sportivo Paraguay (cancha y vereda)|252|-25.31871|-57.64311
Costado del Centro Municipal 10|70|-25.33992|-57.63956
Cancha Areco, comunidad indígena 1|26|-25.32545|-57.63417
Gondra|75|-25.28372|-57.62511
Costado del Cabildo|209|-25.28062|-57.63328
Caacupemí ASU MRA|0|-25.2266|-57.56771
Vía Férrea y Perú|40|-25.27974|-57.61518
Paseo Central Nuestra Señora de la Asunción|120|-25.32568|-57.63418
36 Proyectadas (Ex parada Linea 12)|12|-25.3232|-57.64042
Vereda UCA|110|-25.32312|-57.63666
Plaza Sol Naciente|25|-25.3207|-57.64078
Agapito Morel y Sargento Pereira|10|-25.23356|-57.57384
Seccional 23|26|-25.29765|-57.66333
Ex Fábrica de Vidrio|11|-25.29528|-57.66639
Molinos Harineros del Paraguay|42|-25.28379|-57.66533
Cañadón Chaqueño y Soldado Román (San Jorge)|75|-25.2524|-57.58973
Milenium|74|-25.25062|-57.59134
Capecha 2|130|-25.25412|-57.59918
Parque Mburicaó|400|-25.27388|-57.59393
Refugio Caracol|21|-25.33606|-57.63383
Calle Molinas, atrás de la UCA|30|-25.32487|-57.63683
Santa Rosa Baja|90|-25.24964|-57.5872
Santa Rosa Alta - calle Gral. Roa|250|-25.25055|-57.58975
Albergue El Triángulo|33|-25.29549|-57.66021
Plaza La ANDE|18|-25.28947|-57.66709
Capecha 1|52|-25.25412|-57.59918`;
// Los que el portal nombra sin decir dónde están: nombre y familias
export const REFSIN=`La Paz casi Ka'avove'i|29
Mercado N.º 9, Cemupe|33
Cañadón Sargento Benítez|18
Club Oriental|40
Zona detrás del cerro Lambaré|200
Vereda Seccional 13|13
Varadero|25
Don Nery y (Arroyense)|65
Sub estática|45
Costado de Delfín Chamorro|23
Colegio Presidente Franco|2
Colegio Vicepresidente Sánchez|5
Patricio Escobar|27
Stella Maris|12
4 de Marzo|15
Albergue casa Familiar|166
San Justo|23
Colegio Dalquist|15
Chivato|8
Japon'i (El Pinar)|16
Expopar 2|16
Músicos del Paraguay|28
Tomas Romero Pereira|4
Villa Cateura|60
Predio Centro 10|3
Catalina Domínguez|7
Agapito Morel y Sargento Florentín|10
Agapito Morel y Eulogio Florentín|7
21 Proyectadas entre México y Caballero|40
Coronel Escurra (Villa Belén)|51
21 Proyectadas y Tacuarí|65
18 Proyectadas entre México y Yegros|49
Albergue 27 - 29 EEUU - Maracaná|33
Villa Bartolo|34
28 y 29 EEUU|24
21 Proyectadas entre Perú y Morelos|26
21 Proyectadas entre Paraguarí y Antequera|24
23 Proyectadas entre Marieta y Guillermo Ocampos|28
21 Proyectadas entre Brasil y Rojas Silva|21
José Martí (20 y Miranda)|37
7 Proyectada y Nuestra Señora de la Asunción|26
Club Independiente|15
EEUU entre 27 y 28 Proyectadas|23
21 Proyectadas entre Pa'i Pérez y Rojas Silva|34
21 Proyectadas y Caballero|22
21 Proyectadas y Yegros|30
21 Proyectadas e Independencia Nacional|31
EEUU entre 23 y 24 Proyectadas|20
EEUU entre 19 y 18 Proyectadas|17
EEUU entre 24 y 25 Proyectadas|17
EEUU entre Miranda y Mayor Fleitas|20
EEUU entre 12 y 13 Proyectadas|28
21 Proyectadas entre Chile y Antequera|15
EEUU entre 9 y 10 Proyectadas|22
EEUU y Parapití|10
EEUU entre 17 y 18 Proyectadas|18
EEUU y 16 Proyectadas|16
EEUU entre 22 y 23 Proyectadas|13
9 Proyectadas entre Tacuarí y Antequera|22
EEUU y 24 Proyectadas / Brasil y 21 Proyectadas|14
21 Proyectadas entre Marieta y Mayor Fleitas|17
21 Proyectadas y EEUU|15
EEUU entre 10 y 11 Proyectadas|8
21 Proyectadas y Brasil|18
EEUU entre 14 y 15 Proyectadas|7
EEUU entre 15 y 16 Proyectadas|11
Félix Bogado y Marieta Carnevale|11
Santa Rosa - Albergue 11|6
EEUU entre 11 y 12 Proyectadas|16
Entre Paraguay y México|5
21 Proyectadas y Chile|12
EEUU entre 21 y 22 Proyectadas|16
EEUU de 21 a 26 Proyectadas|5
EEUU entre 16 y 17 Proyectadas|10
Morelos y 19 Proyectadas|5
Morelos y 22 Proyectadas|5
Itá Pytã Punta|50
Albergue Pescadores|19
Laguna Cateura|106
Ñandú|38
35 Proyectadas|5
Puesto de control Mbigua|66
Costanera Sur - Primera rotonda|89
Estacionamiento zona Banco San Miguel|100
Seccional 1|5
Viñas Cué|25
Teniente Lagraña|33
Tare'yi|122`;

// Último pronóstico oficial. Deja de mostrarse cuando pasa la fecha
export const PRONOSTICO={fecha:'2026-12-24',nivel:8.75,min:8.39,max:9.12,emitido:'17/12'};
