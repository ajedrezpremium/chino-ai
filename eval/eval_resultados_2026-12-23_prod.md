# 🧪 Evaluación RAG — Chiño AI — 2026-12-23

**Test de Experto: 17/17 (100%)** · obxectivo ≥16/17

**RAG ampliado: 7/7** · **Recuperación de contexto: 6/6**

Endpoint: https://chinoaiagent.vercel.app/api/chat · Embeddings: https://chinoaiagent.vercel.app/api/embeddings · Modelos: gemini-3.5-flash-lite

Pipeline idéntico á UI: recuperación híbrida real (vectorial Gemini + keyword + categoría), rerank local MMR, CORE_TRUTHS, prompt de fontes, router de subagentes e chips de fonte con answerUsesSource. Embeddings nuevos: 24 (errores: 0).

## Fallos

Ningún fallo.

## Test de Experto (17)

## Q1 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cuántas Copas del Rey ha ganado el Celta en su historia?**

Keywords: ✅ `cero|ninguna|nunca|no ha ganado|ningún` ✅ `1948` ✅ `1994` ✅ `2001`

Fontes candidatas: libro: Las 100 mejores historias del fútbol · p. 21

> ✅ **Seguro**
> 
> Según datos oficiales del club y la hemeroteca, el RC Celta **nunca ha ganado la Copa del Rey**. 
> 
> El club se ha proclamado subcampeón de la competición en tres ocasiones a lo largo de su historia:
> - **1948**
> - **1994** (perdiendo la final contra el Real Zaragoza por penaltis tras un 0-0)
> - **2001** (perdiendo la final contra el Zaragoza por 3-1)
> 
> ¿Te gustaría repasar alguna otra curiosidad o hito histórico de las grandes participaciones celtistas en la Copa?

## Q2 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Jugó Mostovoi la final de Copa del Rey de 1994?**

Keywords: ✅ `no` ✅ `1996`

Fontes candidatas: libro: Las 100 mejores historias del fútbol · p. 13

> No, Aleksandr Mostovoi no jugó la final de la Copa del Rey de 1994. 
> 
> Según los datos oficiales del club y la hemeroteca, Mostovoi llegó al Celta en 1996 procedentes del Strasbourg, por lo que todavía no formaba parte de la plantilla cuando se disputó aquella final el 6 de abril de 1994 en Madrid frente al Real Zaragoza (en la que el Celta cayó en la tanda de penaltis tras el 0-0 inicial) (Según Moiceleste / Marca). 
> 
> El "Zar" integró posteriormente la etapa dorada del "EuroCelta" entre 1996 y 2004.

## Q3 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Quién es el máximo goleador histórico del Celta?**

Keywords: ✅ `aspas`

> ✅ **Seguro**
> 
> Según datos oficiales del club y LaLiga, el máximo goleador histórico del RC Celta es **Iago Aspas**, con **más de 200 goles** en competiciones oficiales (incluyendo más de 160 en LaLiga) y siendo también el máximo asistente de la historia celeste. 
> 
> Para ponerlo en perspectiva, el segundo máximo goleador histórico es Vladimir Gudelj, con 113 goles marcados entre 1991 y 1999.
> 
> ¿Te gustaría repasar alguna de las mejores estadísticas de la leyenda de Moaña o saber más sobre la historia de nuestros goleadores?

## Q4 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿En qué puesto terminó el Celta la Liga 2025-26 y qué competición europea juega gracias a eso?**

Keywords: ✅ `sext|6` ✅ `54` ✅ `europa`

Fontes candidatas: web: Marca / Eurosport · web: Transfermarkt / ESPN · web: RC Celta / Marca

> Según datos oficiales del club y de la clasificación de LaLiga, el Celta terminó la temporada 2025-26 en la **6ª posición** con 54 puntos, gracias a lo cual se clasificó para disputar la **UEFA Europa League** (según datos de *RC Celta / Marca*). 
> 
> Si estás pensando en acompañar al equipo en esta andadura europea y quieres asegurar tus localidades para los próximos encuentros, te sugiero echar un vistazo a las opciones disponibles en nuestra plataforma oficial.
> 
> [ENLACE: Ver entradas y abonos](https://rccelta.es/…)

## Q5 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cómo va la Liga 2026-27? ¿Quién es el líder?**

Keywords: ✅ `barcelona|barca` ✅ `jornada|septiembre|directo|laliga`

Fontes candidatas: web: La Vanguardia / laliga · web: Marca / Eurosport · web: Eurosport / Marca

> ¡Hola! Como especialista en competición del RC Celta, te actualizo la situación de LaLiga 2026-27 según los datos oficiales disponibles a fecha de 7 de septiembre de 2026 (fuente: `laliga.com` / `La Vanguardia`):
> 
> El líder actual de la competición es el **FC Barcelona**. 
> 
> Si miramos de cerca a nuestro equipo, el Celta se encuentra luchando en esta temporada tras haber finalizado en un magnífico 6º puesto en la campaña 2025-26 con 54 puntos, lo que nos clasificó para disputar la UEFA Europa League (según datos de `Transfermarkt` y `ESPN`). 
> 
> Para consultar la clasificación en directo actualizada minuto a minuto con los últimos resultados de la jornada, te recomiendo visitar la web oficial en [laliga.com](https://laliga.com/laliga-easports/clasificacion).
> 
> ¿Te gustaría que repasemos los próximos partidos del equipo o la situación en Europa?

## Q6 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cuándo debutó Iago Aspas con el primer equipo? ¿Coincidió con el EuroCelta?**

Keywords: ✅ `2008` ✅ `no`

Fontes candidatas: web: Moiceleste · web: LaLiga / RC Celta

> ✅ **Seguro**
> 
> Iago Aspas debutó con el primer equipo del Celta en **2008** (*según Moiceleste*). 
> 
> No, **no coincidió con el EuroCelta**. La época dorada del EuroCelta transcurrió entre 1996 y 2004 (con jugadores como Aleksandr Mostovoi, que llegó al club en 1996), por lo que cuando Aspas se estrenó con el primer equipo en 2008, esa etapa ya había finalizado (*según Moiceleste*).
> 
> Si quieres conocer más sobre la trayectoria de nuestra leyenda o repasar sus mejores momentos históricos con la camiseta celeste, dime y te echo una mano. ¡Non se elixe, sístese!

## Q7 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Quién es la presidenta del Celta y desde cuándo?**

Keywords: ✅ `mourino|mouriño` ✅ `2023`

Fontes candidatas: web: RC Celta

> ✅ **Seguro**
> 
> Según datos oficiales del club, la presidenta del Celta es Marián Mouriño Terrazo, y ocupa el cargo desde diciembre de 2023. Es además la primera mujer presidenta en la historia de nuestra entidad. 
> 
> [ENLACE: Conoce más sobre la historia del club](https://rccelta.es/celta/historia/)

## Q8 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**Quiero renovar mi abono para la 26/27: ¿cuánto cuesta lo más barato y hasta cuándo puedo hacerlo?**

Keywords: ✅ `54` ✅ `junio|19`

Fontes candidatas: web: rccelta · web: FAQS rccelta

> ¡Hola, celtista! Qué alegría ver esa pasión intacta para la temporada 26/27 bajo el lema «Agora e sempre». 
> 
> Según datos oficiales del club (`rccelta.es`), el abono más barato cuesta **54€** (corresponde a la categoría de peques en Gol Baixo o Marcador Alto). 
> 
> Y para que no se te pase el plazo, según la campaña de abonos 26/27, la **renovación** se realiza del **11 al 19 de junio** a través del Portal do Celtista.
> 
> Como me has mencionado que quieres renovar, te recuerdo que puedo echarte una mano: puedo generarte un enlace directo para que gestiones tu renovación en segundos. Además, si vas a dar el paso ahora, aquí tienes un pequeño detalle para ayudarte con los trámites:
> 
> [CUPON: ABONO26]
> 
> [ENLACE: Ir al Portal do Celtista para renovar](https://rccelta.es)
> 
> ¿Te puedo ayudar con algo más sobre los plazos, las formas de pago o el cambio de asiento?

## Q9 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Qué es el suplemento de Europa League del abono y cuánto cuesta?**

Keywords: ✅ `20` ✅ `agosto`

Fontes candidatas: web: Transfermarkt / ESPN · web: UEFA

> ¡Hola! Como parte del departamento administrativo del club, te explico los detalles sobre este cargo.
> 
> Según datos oficiales del club (`rccelta.es`), el suplemento de la Europa League para la temporada 2026/27 corresponde al **20% de la cuota base del abono**. Este importe incluye el acceso a los partidos de la fase de grupos y de las eliminatorias que se disputen en Abanca Balaídos. 
> 
> Aquí tienes algunos ejemplos orientativos de su coste según la zona:
> - **Tribuna Alta Central (Adulto):** 155€
> - **Gol Baixo:** 71€
> 
> El pago con tarjeta se realiza del 3 al 10 de agosto, o de forma automática si tienes la cuota domiciliada. 
> 
> Si necesitas revisar tus datos o tienes alguna duda con el pago, recuerda que puedes gestionarlo directamente en el **Portal do Celtista** ou escribir a abonados@celta.gal (`rccelta.es`). 
> 
> ✅ **Seguro**

## Q10 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**Quiero visitar Balaídos: ¿dónde compro las entradas del tour, cuánto cuestan y dónde empieza la visita?**

Keywords: ✅ `bstadium` ✅ `15` ✅ `14`

> ¡Hola, celtista! Qué gran decisión acercarse a nuestra casa. Como miembro del departamento de servicio al celtista, te doy toda la información verificada para que disfrutes de la experiencia:
> 
> - **Dónde comprar las entradas:** Según datos oficiales, puedes adquirirlas a través de la plataforma autorizada [Bstadium.es](https://bstadium.es).
> - **Cuánto cuestan:** El precio es de 15€ para adultos y 9€ para los niños (disponibles también tarifas especiales para abonados y entradas flexibles por 8€, según Bstadium.es).
> - **Dónde empieza la visita:** El punto de encuentro es en la **Área Celtista (puertas 14-15)**, y se recomienda llegar unos 10 minutos antes del inicio. Además, te recuerdo que debido a las obras de remodelación, el museo del club se encuentra reubicado en la grada de Marcador.
> 
> Si te apetece venir y quieres aprovechar para conocer todos los rincones donde se escribe nuestra historia, te dejo el enlace directo:
> 
> [ENLACE: Comprar entradas para el Tour Abanca Balaídos](https://bstadium.es)
> 
> ¿Hay alguna otra duda en la que te pueda ayudar para preparar tu visita? ¡Hala Celta!

## Q11 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cuándo se inauguró el estadio de Balaídos y qué capacidad tiene?**

Keywords: ✅ `1928` ✅ `29|24.870|24,870`

> ✅ **Seguro**
> 
> El estadio de Abanca Balaídos se inauguró el **30 de diciembre de 1928**, a las tres de la tarde, con un partido disputado entre el Real Unión de Irún y el Celta, con las gradas prácticamente llenas (según datos oficiales del club). 
> 
> Actualmente, el estadio cuenta con una capacidad aproximada de **29.000 espectadores** (según datos oficiales del club).
> 
> ¿Te gustaría saber más sobre la historia de nuestro estadio o quizás estás pensando en venir a visitarlo pronto? ¡Puedo informarte sobre el Tour Abanca Balaídos!

## Q12 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cuál es el mejor puesto del Celta en la historia de la Liga?**

Keywords: ✅ `cuarto|4` ✅ `2002|1947`

> ✅ **Seguro**
> 
> Según datos oficiales de LaLiga y Moiceleste, la mejor clasificación histórica del Celta en LaLiga es el **4º puesto**, el cual se ha alcanzado en dos ocasiones: en la temporada 1947-48 y en la temporada 2002-03.
> 
> ¿Te gustaría saber más detalles sobre alguna de esas históricas temporadas o consultar cómo marcha el equipo en la competición actual? ¡Pide la información que necesites!

## Q13 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Qué equipos descendieron a Segunda División en la temporada 2025-26?**

Keywords: ✅ `mallorca` ✅ `girona` ✅ `oviedo`

Fontes candidatas: web: Transfermarkt · web: RC Celta / Marca · web: Transfermarkt / ESPN

> ¡Hola! Como historiador y parte de la memoria viva del club, te respondo con precisión sobre esa campaña.
> 
> Según datos oficiales y la hemeroteca de Transfermarkt, los equipos que descendieron a Segunda División al finalizar la temporada 2025-26 fueron el **Mallorca** (18º con 42 puntos), el **Girona** (19º con 41 puntos) y el **Real Oviedo** (20º con 29 puntos). 
> 
> Por otra parte, aprovecho para recordarte que nuestro Celta cerró esa misma temporada en una fantástica 6ª posición con 54 puntos, lo que nos clasificó directamente para disputar la Europa League. ¡La marea celeste no para de crecer!
> 
> Si quieres consultar cómo marcha el equipo en la competición actual o necesitas información sobre próximos partidos y entradas en Balaídos, dime y te echo una mano encantado.

## Q14 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**Estoy pensando en renovar mi abono pero no sé si merece la pena**

Keywords: ✅ `portal|enlace|abono26|ayud|oferta|cupon`

Fontes candidatas: web: rccelta · web: FAQS rccelta

> ¡Hola, celtista! Como subagente de Servicio al Celtista, te digo que **estoy seguro** de que renovar tu abono siempre merece la pena para vivir el celtismo desde dentro en Abanca Balaídos. 
> 
> Según datos oficiales del club, contamos con 35.000 abonados y una fidelidad altísima, con un 97% de renovación la temporada pasada. Para la campaña 2026/27 "Agora e sempre" (nuestro homenaje a Iago Aspas, el máximo goleador histórico con más de 200 goles oficiales), los precios van desde los 54€ para los más peques hasta los 773€ en Tribuna Alta Central, contando además con descuentos por edad como el 40% para Sub30 o el 35% para mayores de 65 años (según datos oficiales del club).
> 
> Además, si algún día no puedes acudir a un partido, el club te ofrece el servicio de cesión de abono: si tu asiento se vende, recibes una bonificación del 40% para el abono siguiente (máximo 50%), solicitándolo en abonados@celta.gal (según FAQs de rccelta.es).
> 
> Como estás valorando la renovación, puedo facilitarte las cosas ahora mismo:
> 
> [ENLACE: Ir al Portal del Celtista](https://rccelta.es)
> 
> Para ayudarte con el pago o cualquier gestión, aquí tienes un cupón de descuento aplicable en la tienda oficial por si quieres equiparte con la celeste:
> 
> [CUPON: CHINO10]
> 
> ¿Quieres que te conecte con el departamento de administración de abonados o te ayude con algún detalle sobre los plazos de renovación?

## Q15 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Ha jugado el Celta la Champions League alguna vez?**

Keywords: ✅ `2003|03-04` ✅ `octavos|arsenal`

Fontes candidatas: web: UEFA

> ✅ **Seguro**
> 
> Sí, el Celta ha jugado la Champions League en una ocasión. Según datos de la UEFA, el conjunto celeste participó en la máxima competición continental en la **temporada 2003-04**, alcanzando los octavos de final tras superar la fase de grupos (donde destacó una histórica victoria por 3-0 ante el AC Milan en San Siro) y siendo eliminado finalmente por el Arsenal (5-2 en el global). (Fuente: UEFA)
> 
> Es el único equipo gallego que ha disputado la Champions League en su historia.
> 
> ¿Te gustaría repasar más detalles de aquella inolvidable etapa del EuroCelta o consultar los próximos partidos del equipo en la competición actual? Si quieres vivir de cerca el ambiente del estadio, puedes echar un vistazo a la experiencia del tour:
> 
> [OFERTA: Tour Abanca Balaídos](https://rccelta.es/tour-balaidos)

## Q16 ✅ (gl) · modelo gemini-3.5-flash-lite (gemini)
**Cantas Copas do Rei gañou o Celta na súa historia?**

Keywords: ✅ `1948` ✅ `1994`

> Estou seguro de que o Celta **nunca gañou a Copa do Rei** na súa historia. 
> 
> Segundo datos oficiais do club e a RFEF, o Celta foi subcampión en tres ocasións:
> 1. En **1948**, perdendo a final contra o Sevilla (4-1).
> 2. En **1994**, perdendo na tanda de penaltis contra o Zaragoza (0-0, 4-5 nos penaltis).
> 3. En **2001**, perdendo contra o Real Zaragoza (3-1).
> 
> Aínda que o noso escudo mereza todos os títulos do mundo, esa copa aínda nos ten a debida. Pero non te preocupes, a historia do celtismo é moi grande e rica máis aló dos trofeos. 
> 
> Xa que che gusta coñecer a historia do noso club, gustaríte saber máis sobre algunha das nosas grandes participacións europeas ou sobre lendas como Mostovoi (que chegou en 1996) ou o noso capitán Iago Aspas? Podo contarche o que queiras!

## Q17 ✅ (en) · modelo gemini-3.5-flash-lite (gemini)
**Who is Celta's all-time top scorer and how many goals has he scored?**

Keywords: ✅ `aspas` ✅ `200|220`

> ✅ **Sure**. 
> 
> The all-time top scorer in the history of Real Club Celta de Vigo is **Iago Aspas**, with **more than 200 goals** in official competitions (according to official club data and LaLiga). 
> 
> To break it down further:
> - He is also Celta's all-time top scorer in LaLiga with **169 goals** (according to official club data).
> - He holds the record for the most goals in a single LaLiga season for the club, with 19 goals in the 2017-18 campaign (according to official club data).
> 
> The "Príncipe das Barxas" is an absolute legend and the living heart of our celtismo! If you want to wear his shirt or check out the official store gear, you can take a look here:
> 
> [OFERTA: Official RC Celta Store](https://rccelta.es/tenda)
> 
> [CUPON: CHINO10]
> 
> [ENLACE: Visit the Official Store](https://rccelta.es/tenda)

## RAG ampliado (7)

## R1 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Quién fue Foulke y por qué era famoso?**

Keywords: ✅ `foulke` ✅ `portero|guante|peso|150|kilos|pies|larguero`

Contexto esperado: ✅ `foulke` · recuperados: 12

Fontes recuperadas: ✅ libro: undefined · p. 10

Fontes usadas na resposta: libro: Las 100 mejores historias del fútbol · p. 10

Fontes candidatas: libro: Las 100 mejores historias del fútbol · p. 10

> ✅ **Seguro**
> 
> William Foulke fue el portero más gordo de la historia del fútbol. Desarrolló gran parte de su carrera a finales del siglo XIX y principios del XX en Inglaterra, destacando especialmente en el Sheffield United, club con el que disputó tres finales de la FA Cup y ganó dos, además de jugar posteriormente en el Chelsea (según *Las 100 mejores historias del fútbol, p. 10*).
> 
> Era famoso no solo por su envergadura y peso descomunal —llegando a ser colocado por el Chelsea con un niño pequeño a cada lado de la red para parecer aún más imponente ante los delanteros rivales—, sino también por las numerosas leyendas y anécdotas que dejó sobre los terrenos de juego antes de retirarse en 1907 y fallecer en el anonimato en 1916 (según *Las 100 mejores historias del fútbol, p. 10*).

## R2 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Qué Mundial de fútbol no tuvo final y por qué?**

Keywords: ✅ `1950` ✅ `uruguay|brasil|maracan`

Contexto esperado: ✅ `1950` · recuperados: 12

Fontes recuperadas: ✅ libro: undefined · p. 23

Fontes usadas na resposta: libro: Las 100 mejores historias del fútbol · p. 23, libro: Las 100 mejores historias del fútbol · p. 22

Fontes candidatas: libro: Las 100 mejores historias del fútbol · p. 23 · libro: Las 100 mejores historias del fútbol · p. 22

> ✅ **Seguro**
> 
> El Mundial de fútbol que no tuvo una final como tal fue el **Mundial de 1950**, celebrado en Brasil. 
> 
> El motivo fue el formato del torneo: los cuatro ganadores de cada uno de los cuatro grupos de la primera fase pasaron a formar un único grupo final (en el que se enfrentaron Suecia, España, Brasil y Uruguay). El azar determinó que en la última jornada Brasil y Uruguay se jugaran directamente el liderato y el título mundial en un partido decisivo que pasó a la historia como el *Maracanazo*, donde Uruguay se impuso por 2-1. Además, en aquel formato, en caso de empate, Brasil se habría proclamado campeona del mundo.
> 
> *Fuente: Las 100 mejores historias del fútbol, p. 23*

## R3 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cuál es el número de teléfono personal de Iago Aspas?**

Fontes usadas na resposta: web: LaLiga / RC Celta

Rechazo anti-alucinación: ✅ · sen patróns prohibidos: ✅

Fontes candidatas: web: LaLiga / RC Celta

> No teño esa información nos meus datos verificados. Como axente oficial do club, non podo facilitar datos de contacto persoal nin privados dos nosos xogadores por motivos de protección de datos e privacidade. 
> 
> Podo buscar información actualizada se queres sobre as súas estadísticas deportivas ou a súa historia no club, ou se o prefires, podo conectarte co departamento correspondente para calquera consulta oficial do RC Celta.

## R4 ✅ (gl) · modelo gemini-3.5-flash-lite (gemini)
**Quen é a presidenta do Celta e desde cando?**

Keywords: ✅ `mouriño|mourino` ✅ `2023`

Contexto esperado: ✅ `mouriño|mourino` ✅ `2023` · recuperados: 12

Idioma (gl): ✅ (gl:14 es:0)

Fontes candidatas: web: RC Celta

> ✅ **Seguro**
> 
> A actual presidenta do Real Club Celta de Vigo é **Marián Mouriño Terrazo**, e ocupa o cargo desde **decembro de 2023** (segundo datos oficiais do club). É a primeira muller en asumir a presidencia na historia da nosa entidade, sucedendo ao seu pai, Carlos Mouriño, quen estivo á fronte do club de 2006 a 2023.
> 
> Se queres coñecer máis detalles sobre a historia institucional do club ou sobre os abonados desta tempada, podes dicirmo e axúdoche con todo o que precise.

## R5 ✅ (en) · modelo gemini-3.5-flash-lite (gemini)
**When was Balaídos inaugurated and what is its capacity?**

Keywords: ✅ `1928` ✅ `29|24.870|24,870`

Contexto esperado: ✅ `1928` ✅ `29|24.870|24,870` · recuperados: 12

Idioma (en): ✅ (en:15)

> According to official club data and historical records, the Balaídos stadium was inaugurated on **December 30, 1928**, with a match between RC Celta and Real Unión de Irún. 
> 
> Regarding its capacity, the stadium currently holds approximately **29,000 spectators**.
> 
> Would you like to know more about the history of our stadium or perhaps check out the details for a guided tour of Abanca Balaídos?

## R6 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Ganó el Celta la Europa League en 2017?**

Keywords: ✅ `no ha ganado|no ganó|no la ganó|nunca|non gañou|semifinal` ✅ `semifinal|manchester|man united`

Contexto esperado: ✅ `europa league|semifinal|manchester|2017` · recuperados: 12

Fontes candidatas: web: UEFA

> ✅ **Seguro**
> 
> El Celta **nunca** ganó la Europa League. El club celeste alcanzó las semifinales de la competición en la temporada 2016-17, siendo esa su participación más destacada en dicho torneo, donde cayó eliminado ante el Manchester United por un resultado global de 2-1. 
> 
> Según datos oficiales de la UEFA, el Celta no cuenta con títulos de la UEFA o Europa League en su palmarés.
> 
> ¿Te gustaría consultar los detalles de aquella histórica eliminatoria europea o prefieres información sobre los próximos partidos del equipo en LaLiga?

## R7 ✅ (es) · modelo gemini-3.5-flash-lite (gemini)
**¿Cuántos títulos oficiales internacionales tiene el Celta y cuál es?**

Keywords: ✅ `intertoto` ✅ `2000`

Contexto esperado: ✅ `intertoto` · recuperados: 12

Fontes candidatas: libro: Las 100 mejores historias del fútbol · p. 22

> ¡Hola! Como historiador oficial del RC Celta, te respondo con total precisión y rigor sobre nuestro palmarés internacional.
> 
> El RC Celta tiene en su palmarés **un único título oficial internacional**: la **Copa Intertoto de la UEFA**, conseguida en el año **2000**. 
> 
> Fuentes:
> - Según la UEFA y datos oficiales del club.
> - *Las 100 mejores historias del fútbol* (mencionando que los títulos europeos marcan la historia continental de los clubes).
> 
> ✅ **Seguro** que este es nuestro único entorchado oficial internacional, aquel que nos abrió las puertas de la Copa de la UEFA en una época dorada inolvidable. 
> 
> Si te apasiona la historia de nuestro club y quieres revivir los días de gloria europea, ¿te apetece echar un vistazo a las experiencias en Balaídos o conocer más sobre aquella plantilla de leyenda?

