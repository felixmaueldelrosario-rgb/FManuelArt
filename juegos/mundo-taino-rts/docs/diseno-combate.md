# Plan de diseño · Fase 2: la guazábara en el Cacicazgo de Higüey

Guía para la siguiente fase del juego de estrategia. Adapta a Mundo Taíno la ficha de género
«real-time strategy» de [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios)
(licencia MIT, Donchitos), revisada el 29 de noviembre de 2026. El kit completo no se instaló en este
repositorio: está pensado para ser la base de su propio repositorio y sus comprobaciones automáticas
afectarían también al sitio web.

## Estado actual frente a la ficha

| Pauta de la ficha | En el juego hoy | Qué falta |
|---|---|---|
| **Órdenes obedecidas**: la unidad hace lo que se le dijo; los obreros no se atascan entre sí | Sí: quien camina tiene paso, quien está quieto se aparta, quien trabaja no se mueve | Mantenerlo al añadir combate (un guerrero no debe abandonar una orden por su cuenta) |
| **Cada orden responde al instante**: marca donde se tocó, aro bajo los seleccionados y un sonido corto | Marca y aro, sí | El sonido de respuesta (un golpe de mayohuacán, el tambor taíno, o una voz breve) |
| **Aviso de ataque**: una pelea fuera de la vista suena, marca el minimapa y una tecla lleva allí | No hay ataques todavía | Alerta, punto rojo en el minimapa y tecla/botón «Ir al ataque» |
| **Habilidad en la pelea**: pocas unidades bien llevadas vencen a una multitud dejada sola | No hay combate | Retirar a un herido le salva la vida; el flechero golpea y se aparta |
| **Tropas que se contrarrestan** en círculo, cada una reconocible por su forma | Diseñado en Yucayeque (flechero > defensor > flechero…) | Llevarlo al mapa grande con siluetas claras |
| **Oleadas con aviso**: el rival manda grupos cada vez mayores con un aviso antes de cada uno | No | Ver «Propuesta» abajo |
| Niebla de guerra y exploración | Sí | — |
| Mejoras investigadas en edificios | Mejoras de nivel de edificios | Tecnologías tipo Yucayeque (coa, nasas, bateas, gubias) |

## Propuesta para Mundo Taíno

**El rival**: un yucayeque vecino al otro lado del Río Yuma. Con el modelo «oleadas con aviso» de la
ficha, que es el que funciona sin una IA que piense como un jugador:

1. **Calma inicial** (unos 5 minutos): tiempo para pescar, lavar oro y levantar el batey.
2. **Aviso**: un caracol (fotuto) suena 30 segundos antes de cada oleada, y el minimapa marca el vado
   por donde vienen. Los vados ya son pasos obligados: defenderlos es la decisión táctica central.
3. **Oleadas crecientes**: cada una un poco mayor y con otra mezcla de tropas.
4. **Victoria**: derribar el caney rival. **Derrota**: perder el caney propio.

**Tropas y su círculo** (siluetas distintas para leerlas de lejos):

| Tropa | Arma | Vence a | Pierde contra |
|---|---|---|---|
| Guerrero | Macana | Edificios y flecheros que alcanza | Flecheros a distancia |
| Flechero | Arco | Guerreros que se acercan | Defensores rápidos |
| Defensor de vado | Lanza y escudo de yagua | Guerreros en el vado | Flecheros |
| Naboría (ciudadano-soldado) | Coa | — (débil) | Todos; si cae queda herida, como en Yucayeque |

**Dónde se preparan**: el batey entrena guerreros; la atalaya, flecheros. Las ventajas de +50 % de
Yucayeque sirven como punto de partida para equilibrar.

## Fuera de esta fase

Según la ficha, estas piezas son más arriesgadas y conviene probarlas después de jugar la fase 2:
un rival que explora y se adapta como un jugador, tropas que se mueven en grupo manteniendo la
formación en combate, héroes con habilidades (un cacique como Cotubanamá), y una campaña de misiones
por los cacicazgos de Quisqueya.

## Cuidado histórico

Las guazábaras eran enfrentamientos reales entre cacicazgos y, sobre todo, la resistencia taína a la
conquista. El juego enfrenta a yucayeques entre sí; si se incluye la conquista, los hechos (como la
resistencia de Cotubanamá en Higüey y su refugio en Saona) deben contarse fieles, sin inventar.
