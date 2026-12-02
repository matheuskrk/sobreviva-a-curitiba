// Percurso sem fim: a pista é sorteada aos poucos, à frente da capivara, e a cidade é montada em volta dela.
// As regras são sempre as mesmas; o sorteio (com semente) decide a ordem das peças.
//
// Como a pista nunca cruza a si mesma:
//   - o rumo fica sempre entre -90° e +90° em relação ao norte, então ela nunca volta para trás;
//   - para ir de um lado para o outro (leste <-> oeste) ela precisa antes avançar bastante para o norte.

const PASSO = 2;                 // um ponto da pista a cada 2 m, como no percurso do mapa
const RAIO = 52;                 // raio médio das esquinas, em metros: 90° ocupam uns 85 m
const ENTRADA = .25;             // fração da curva usada para entrar nela (e para sair); no resto o raio é constante, como num arco
const RETA_MIN = 62;             // reta mínima entre curvas (cabe a placa, 30 m antes)
const AVANCO_TROCA = 190;        // avanço para o norte antes de virar para o lado oposto
const AVANCO_REPETE = 110;       // avanço antes de virar de novo para o mesmo lado
const DE_LADO = 60;              // a partir deste rumo (em graus), a pista está "de lado" e valem as duas distâncias acima
const GRAU = Math.PI / 180;

const RUAS = ['Rua Voluntários da Pátria', 'Rua Barão do Rio Branco', 'Rua Monsenhor Celso', 'Rua Dr. Muricy', 'Rua Marechal Deodoro',
  'Rua José Loureiro', 'Rua André de Barros', 'Rua Pedro Ivo', 'Rua Visconde de Nácar', 'Rua Visconde do Rio Branco', 'Rua Comendador Araújo',
  'Rua Emiliano Perneta', 'Rua Saldanha Marinho', 'Rua Cruz Machado', 'Rua Carlos de Carvalho', 'Rua Desembargador Westphalen',
  'Rua 24 de Maio', 'Rua Lourenço Pinto', 'Rua Alferes Poli', 'Rua Brigadeiro Franco', 'Rua Presidente Faria', 'Rua Riachuelo',
  'Rua São Francisco', 'Rua Treze de Maio', 'Rua Trajano Reis', 'Rua Mateus Leme', 'Rua Nilo Cairo', 'Rua Tibagi', 'Rua Mariano Torres',
  'Rua João Negrão', 'Rua General Carneiro', 'Rua Amintas de Barros', 'Alameda Cabral', 'Alameda Princesa Isabel', 'Avenida Vicente Machado',
  'Avenida Visconde de Guarapuava', 'Avenida Silva Jardim', 'Avenida Iguaçu', 'Avenida Cândido de Abreu', 'Avenida João Gualberto',
  // nestas duas o jogo coloca os ônibus
  'Avenida Sete de Setembro', 'Rua Marechal Floriano Peixoto'];
const PRACAS = ['Praça Osório', 'Praça Carlos Gomes', 'Praça Eufrásio Correia', 'Praça Santos Andrade', 'Passeio Público', 'Praça 19 de Dezembro',
  'Praça João Cândido', 'Praça Tiradentes', 'Praça Zacarias', 'Praça Rui Barbosa', 'Praça do Japão', 'Praça da Espanha', 'Praça Oswaldo Cruz',
  'Largo da Ordem', 'Praça Garibaldi', 'Praça Generoso Marques', 'Praça da Ucrânia', 'Praça Santos Dumont', 'Praça Itália', 'Praça Portugal'];

export function sorteador(semente) { // mulberry32
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const novaSemente = () => Math.floor(Math.random() * 1e9);

// ---------- a pista ----------
export function criaTrilha(semente, inicial = 3000) {
  const C = 16, grade = new Map(), C2 = 64, larga = new Map();
  const T = {step: PASSO, n: 0, len: 0, rev: 0, X: [], Z: [], DX: [], DZ: [], legs: [], viradas: [], ruas: [], semente};
  let R, x, z, rumo, ultimoLado, avanco, proxPraca, nPraca, filaRuas;
  const entre = (a, b) => a + (b - a) * R();

  const ponto = () => {
    const i = T.n++;
    T.X.push(x); T.Z.push(z); T.DX.push(Math.sin(rumo)); T.DZ.push(-Math.cos(rumo));
    T.len = i * PASSO;
    const k = Math.floor(x / C) * 65536 + Math.floor(z / C); let a = grade.get(k); if (!a) grade.set(k, a = []); a.push(i);
    if (i % 6 === 0) { const k2 = Math.floor(x / C2) * 65536 + Math.floor(z / C2); let b = larga.get(k2); if (!b) larga.set(k2, b = []); b.push(i); }
  };
  // quanto do giro já foi feito na fração 'u' da curva: a curvatura sobe macia, fica constante e desce macia
  const arco = u => u > .5 ? 1 - arco(1 - u) : (u < ENTRADA ? (u - ENTRADA / Math.PI * Math.sin(Math.PI * u / ENTRADA)) / 2 : u - ENTRADA / 2) / (1 - ENTRADA);
  // anda 'metros' em frente, mudando o rumo aos poucos até somar 'giro'
  const anda = (metros, giro = 0) => {
    const n = Math.max(1, Math.round(metros / PASSO)), r0 = rumo;
    for (let k = 1; k <= n; k++) {
      const u = k / n, meio = r0 + giro * arco((k - .5) / n);
      x += Math.sin(meio) * PASSO; z -= Math.cos(meio) * PASSO; avanco += Math.cos(meio) * PASSO;
      rumo = r0 + giro * arco(u);
      ponto();
    }
    rumo = Math.round((r0 + giro) / GRAU) * GRAU;
  };
  const novaRua = () => {
    if (!filaRuas.length) { filaRuas = RUAS.slice(); for (let i = filaRuas.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [filaRuas[i], filaRuas[j]] = [filaRuas[j], filaRuas[i]]; } }
    if (T.len < PARQUE_FIM) return; // dentro do parque a rua continua sendo o parque
    T.ruas.push({s: T.len, nome: filaRuas.pop()});
  };
  // reta; de tempos em tempos há uma praça no meio dela
  const reta = metros => {
    if (T.len + metros * .5 >= proxPraca) {
      metros = Math.max(metros, 110);
      anda(metros / 2);
      const nome = nPraca < 7 ? PRACAS[nPraca] : PRACAS[7 + Math.floor(R() * (PRACAS.length - 7))];
      T.legs.push({s: T.len, name: nome, kind: 'praca'}); nPraca++;
      proxPraca = T.len + entre(520, 820);
      anda(metros / 2);
    } else anda(metros);
  };
  const curva = (graus, trocaDeRua, raio = RAIO) => {
    const ini = T.len, giro = graus * GRAU;
    anda(Math.abs(giro) * raio + 4, giro);
    T.viradas.push({ini, fim: T.len, lado: Math.sign(graus), ang: Math.abs(graus), aberta: raio >= 75}); // 'aberta': curvão longo, de placa suave
    const depois = Math.round(rumo / GRAU);
    if (Math.abs(depois) >= DE_LADO) { ultimoLado = Math.sign(depois); avanco = 0; }
    if (trocaDeRua) novaRua();
  };
  // um giro é permitido se a pista não passa de ±90° e não vai acabar encostando num trecho anterior
  const pode = graus => {
    const depois = Math.round(rumo / GRAU) + graus;
    if (Math.abs(depois) > 90) return false;
    if (Math.abs(depois) >= DE_LADO && ultimoLado) {
      if (Math.sign(depois) !== ultimoLado) return avanco >= AVANCO_TROCA;
      return Math.abs(Math.round(rumo / GRAU)) >= DE_LADO || avanco >= AVANCO_REPETE;
    }
    return true;
  };
  const escolhe = lista => { const ok = lista.filter(pode); return ok.length ? ok[Math.floor(R() * ok.length)] : 0; };

  // sorteia um dos ângulos, para um lado ou para o outro, entre os que cabem agora
  const dosDoisLados = angulos => escolhe(angulos.flatMap(a => [a, -a]));
  // manobras com mais de uma curva quase coladas. Devolve false se a primeira não couber
  const emSerie = (primeiro, vezes) => {
    let giro = primeiro;
    if (!giro) return false;
    for (let k = 0; k < vezes; k++) {
      curva(giro, k === vezes - 1);
      if (k === vezes - 1 || !pode(-giro)) { if (k < vezes - 1) novaRua(); break; }
      anda(k === 0 ? entre(10, 24) : entre(34, 46)); giro = -giro; // antes da terceira curva sobra espaço para a placa dela
    }
    return true;
  };

  // uma peça: um pedaço de reta e, em seguida, uma manobra
  const peca = () => {
    reta(entre(RETA_MIN, R() < .07 ? 280 : 160)); // quase sempre retas curtas; de vez em quando uma avenida comprida
    const atual = Math.round(rumo / GRAU), sorte = R();
    let graus = 0, raio = RAIO;
    if (sorte < .20) graus = dosDoisLados([90]);                               // esquina arredondada
    else if (sorte < .32) graus = dosDoisLados([60, 75]);                      // curva média
    else if (sorte < .72) { graus = dosDoisLados([60, 75, 90]); raio = entre(75, 115); } // curvão longo e aberto, o mais comum
    else if (sorte < .95) { if (emSerie(dosDoisLados([60, 90]), 2)) return; }  // curva em S, em dois arcos
    else if (sorte < .99) { graus = dosDoisLados([45]); raio = entre(70, 95); } // raramente, um desvio de 45°
    if (!graus) {
      // nada sorteado coube: se a pista está virada para um lado, volta para o norte; senão, segue reto
      if (Math.abs(atual) >= 30) graus = -atual;
      else if (atual) graus = -Math.sign(atual) * 30;
      else { reta(entre(RETA_MIN, 120)); return; }
    }
    curva(graus, Math.abs(graus) >= 60, raio);
  };

  T.estende = alvo => { while (T.len < alvo) peca(); };
  T.reinicia = nova => {
    T.semente = nova; R = sorteador(nova);
    for (const v of [T.X, T.Z, T.DX, T.DZ, T.legs, T.viradas, T.ruas]) v.length = 0;
    grade.clear(); larga.clear(); T.n = 0; T.len = 0;
    x = 0; z = 0; rumo = 0; ultimoLado = 0; avanco = 0; nPraca = 0; proxPraca = 330; filaRuas = [];
    T.ruas.push({s: 0, nome: 'Parque Barigui'});
    ponto(); anda(70); // largada em linha reta, só até pegar embalo
    // no parque a pista faz curvas largas e suaves, em S, para o começo não ser uma reta comprida
    { const lado = R() < .5 ? 1 : -1; const a = Math.round(entre(38, 48)), b = Math.round(entre(70, 85)); curva(lado * a, false, entre(105, 120)); anda(10); curva(-lado * b, false, entre(105, 120)); anda(10); curva(lado * (b - a), false, entre(100, 115)); anda(20); }
    T.estende(inicial);
  };
  const vizinhos = (px, pz, usa) => { const cx = Math.floor(px / C), cz = Math.floor(pz / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = grade.get((cx + i) * 65536 + cz + j); if (a) for (const q of a) usa(q); } };
  // distância até a pista (só enxerga o que está a poucas dezenas de metros; longe disso devolve 1e9)
  T.nearest = (px, pz) => { let b = 1e18, bi = 0; vizinhos(px, pz, q => { const dx = T.X[q] - px, dz = T.Z[q] - pz, d = dx * dx + dz * dz; if (d < b) { b = d; bi = q; } }); return [b < 1e18 ? Math.sqrt(b) : 1e9, bi]; };
  T.near = (px, pz) => T.nearest(px, pz)[0];
  // há pista a menos de 'raio' metros? (precisão de uns 6 m, para distâncias grandes)
  T.pistaPerto = (px, pz, raio) => {
    const r2 = raio * raio;
    for (let cx = Math.floor((px - raio) / C2); cx <= Math.floor((px + raio) / C2); cx++)
      for (let cz = Math.floor((pz - raio) / C2); cz <= Math.floor((pz + raio) / C2); cz++) {
        const a = larga.get(cx * 65536 + cz); if (a) for (const q of a) { const dx = T.X[q] - px, dz = T.Z[q] - pz; if (dx * dx + dz * dz < r2) return true; }
      }
    return false;
  };
  T.ruaEm = s => { let lo = 0, hi = T.ruas.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T.ruas[m].s <= s) lo = m; else hi = m - 1; } return T.ruas[lo].nome; };
  T.reinicia(semente);
  return T;
}

// ---------- a cidade em volta ----------
// fileiras de prédios, da calçada ao horizonte. 'folga' é a distância mínima de qualquer parte da pista: as fileiras
// de trás ficam longe dela para não tomar o lugar das fachadas de um trecho que vem depois
const FILEIRAS = [
  {dist: 10.4, prof: [11, 20], larg: [13, 28], vao: [.2, 1], vazio: .04, torre: .025, folga: 0},
  {dist: 33, prof: [13, 22], larg: [16, 32], vao: [1, 3], vazio: .10, torre: .03, folga: 26},
  {dist: 61, prof: [15, 24], larg: [18, 34], vao: [1.5, 5], vazio: .14, torre: .10, folga: 50},
  {dist: 94, prof: [18, 26], larg: [22, 38], vao: [3, 9], vazio: .18, torre: .18, folga: 78},
  {dist: 134, prof: [18, 28], larg: [24, 42], vao: [5, 16], vazio: .22, torre: .28, folga: 112},
];
// a cidade alterna entre centro (prédios) e bairros (casas). A cada três trechos, o sorteio escolhe um para ser bairro
const TRECHO = 700;
// nos bairros, no lugar das três primeiras fileiras de prédios há fileiras de casas, com quintal entre elas
const CASAS = [
  {recuo: 11.2, chance: .97, folga: 0},
  {recuo: 31, chance: .92, folga: 24},
  {recuo: 51, chance: .88, folga: 40},
  {recuo: 71, chance: .82, folga: 58},
];
const CASA_SOLTA = .05; // no centro, chance de um lote da calçada ter uma casa em vez de prédio
const PREDINHO = .06;   // nos bairros, chance de um lote das três primeiras fileiras ter um predinho residencial
// predinhos comerciais: de vez em quando um lote junto à rua vira loja. É mais comum onde um bairro encontra o centro
const FAIXA_COMERCIO = 110; // metros de cada lado da divisa
const CHANCE_LOJA = {divisa: .36, fora: .044};
// a corrida começa no Parque Barigui: nos primeiros ~30 s (cerca de 900 m) não há prédios, só árvores
export const PARQUE_FIM = 510; // cerca de 15 s de corrida
export const PONTE_S = PARQUE_FIM - 50; // a pequena ponte sobre o riacho, pouco antes das casas
// no parque todo o chão é gramado, sem calçada: a grama vai até a beira da pista
export const GRAMA_FIM = PARQUE_FIM;
// relevo do parque: morrinhos de grama que furam a água de uma cidade alagada. Valor de 'relevo' em metros acima da lâmina
// d'água (negativo = debaixo dela); quem chama zera o relevo junto da pista
const fade = x => x * x * (3 - 2 * x), degrau = (a, b, x) => fade(Math.max(0, Math.min(1, (x - a) / (b - a))));
const reticulado = (sem, i, j) => (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(sem | 0, 2246822519)) >>> 0;
function ruidoSuave(sem, x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = fade(x - i), v = fade(z - j), h = (a, b) => reticulado(sem, i + a, j + b) / 4294967296;
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}
// gramado ondulado (0 a 1) e lago (0 = terra, 1 = água): o Barigui tem gramados abertos e um lago com penínsulas
export const colinas = (sem, x, z) => .65 * ruidoSuave(sem, x / 70, z / 70) + .35 * ruidoSuave(sem + 991, x / 30, z / 30);
export const lago = (sem, x, z) => 1 - degrau(.42, .52, .7 * ruidoSuave(sem + 555, x / 120, z / 120) + .3 * ruidoSuave(sem + 77, x / 50, z / 50));
// trechos do parque com floresta mais fechada
const FLORESTAS = [200, 390];
export const florestasDoParque = sem => FLORESTAS.map((c, i) => c + (sorteador((sem ^ Math.imul(i + 3, 7919)) >>> 0)() * 80 - 40));
const ARAUCARIAS = 32; // tentativas de plantar araucária a cada 200 m (as que não cabem ficam de fora)

// o trecho da pista em 's' é bairro (casas) ou centro (prédios)?
export const BAIRRO_FIM = PARQUE_FIM + 700; // logo depois do parque vem um bairro de casas (700 m), e só então o centro
export function bairroEm(semente, s) {
  if (s < PARQUE_FIM) return false; // o parque não é bairro nem centro
  if (s < BAIRRO_FIM) return true;
  s -= BAIRRO_FIM; // dali em diante o sorteio de sempre, começando pelo centro
  const trecho = Math.floor(s / TRECHO), ciclo = Math.floor(trecho / 3), sorte = sorteador((semente ^ Math.imul(ciclo + 7, 0x85EBCA6B)) >>> 0)();
  return trecho - ciclo * 3 === (ciclo ? Math.floor(sorte * 3) : 1 + Math.floor(sorte * 2)); // a largada é sempre no centro
}

// 's' está perto de uma divisa entre bairro e centro?
export const comercioEm = (semente, s) => bairroEm(semente, Math.max(0, s - FAIXA_COMERCIO)) !== bairroEm(semente, s + FAIXA_COMERCIO);

// salgueiros só crescem nos bairros de casas, e a pelo menos 80 m da divisa com os prédios altos do centro
export const salgueiroEm = (semente, s) => [-80, 0, 80].every(d => bairroEm(semente, Math.max(0, s + d)));

// Sorteia o que há em volta de um pedaço da pista. 'serve(cantos, folga)' diz se o terreno está livre.
//   aceita(cantos, altura, número) registra um prédio;  casa(dados) ergue uma casa;  predinho(dados), um residencial pequeno;
//   loja(dados), um predinho comercial
//   araucaria(x, z, tamanho) planta uma araucária;  bosque(mudas, espécie, quantas) planta um grupo, se couber
// Devolve onde ficam as ruas que cruzam a pista.
export function loteia({semente, k, s0, s1, trackAt, viradas, serve, aceita, casa, predinho, loja, araucaria, bosque, arv, verde}) {
  const mult = arv ? arv() : 1; // quanto mais árvores o jogador plantou, mais árvores são sorteadas (1 = normal)
  const R = sorteador((semente ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0), entre = (a, b) => a + (b - a) * R();
  const ehBairro = s => bairroEm(semente, s);
  const travessas = [];
  for (let s = s0 + entre(20, 90); s < s1 - 20; s += entre(95, 160)) travessas.push(s);
  let n = 0;
  const retangulo = (cx, cz, dx, dz, larg, prof) => {
    const ax = dx * larg / 2, az = dz * larg / 2, bx = -dz * prof / 2, bz = dx * prof / 2;
    return [[cx - ax - bx, cz - az - bz], [cx + ax - bx, cz + az - bz], [cx + ax + bx, cz + az + bz], [cx - ax + bx, cz - az + bz]];
  };
  const predio = (cantos, chanceDeTorre, folga, noBairro) => {
    const sorte = R(), torre = entre(52, 108), baixo = entre(6, 20);
    if (!serve(cantos, folga)) return;
    // no bairro os prédios do fundo são todos baixos; no centro, 0 deixa o jogo escolher a altura pela área
    aceita(cantos, noBairro ? Math.round(6 + baixo * .4) : sorte < chanceDeTorre ? Math.round(torre) : sorte < .55 ? Math.round(baixo) : 0, k * 887 + n++);
  };
  // casa curitibana: sobrado ou casa de madeira, com telhado de duas águas (às vezes bem inclinado, como nas casas polonesas)
  const casaEm = (cx, cz, dx, dz, larg, prof, folga) => {
    const alt = entre(3.8, 6.4), telhado = R() < .35 ? entre(3.6, 5) : entre(2, 3.2), deFrente = R() < .55, cantos = retangulo(cx, cz, dx, dz, larg, prof);
    if (serve(cantos, folga)) casa({cantos, centro: [cx, cz], rumo: [dx, dz], larg, prof, alt, telhado, deFrente, numero: k * 887 + n++});
  };
  const ergueCasa = (s, lado, recuo, folga) => {
    const larg = entre(7, 11), prof = entre(8, 11.5);
    const [cx, cz, dx, dz] = trackAt(s, lado * (recuo + prof / 2));
    casaEm(cx, cz, dx, dz, larg, prof, folga);
  };
  const naRua = (meio, meiaLarg) => travessas.some(t => Math.abs(t - meio) < meiaLarg + 6);

  const ehComercio = s => comercioEm(semente, s);

  // um lote que vira loja, nas duas primeiras fileiras. Devolve a largura que ele ocupa, ou 0 se a loja não coube
  const sorteiaLoja = s => R() < (ehComercio(s) ? CHANCE_LOJA.divisa : CHANCE_LOJA.fora);
  const poeLoja = (s, lado, recuo, folga) => {
    const larg = entre(8, 15), prof = entre(10, 13.5), alt = entre(7.2, 10.8), meio = s + larg / 2;
    if (meio >= s1 || naRua(meio, larg / 2)) return 0;
    const [cx, cz, dx, dz] = trackAt(meio, lado * (recuo + prof / 2)), [px, pz] = trackAt(meio), d = Math.hypot(px - cx, pz - cz) || 1;
    const cantos = retangulo(cx, cz, dx, dz, larg, prof);
    if (!serve(cantos, folga)) return 0;
    loja({cantos, centro: [cx, cz], rumo: [dx, dz], frente: [(px - cx) / d, (pz - cz) / d], larg, prof, alt, numero: k * 887 + n++});
    return larg;
  };

  // 0. áreas verdes: conforme o jogador planta, a cidade ganha jardins, praças arborizadas e parques junto à pista.
  // (só sorteia quando há mais árvores que o normal: sem plantio nada muda no mapa, nem o sorteio)
  if (verde && mult > 1) {
    const p = mult - 1; // 0 a 5
    const alvo = p * 1.4, quantas = Math.floor(alvo) + (R() < alvo - Math.floor(alvo) ? 1 : 0); // (parte das tentativas não cabe e é descartada)
    for (let v = 0; v < quantas; v++) {
      const q = R(), pPraca = Math.min(1, p / 1.5) * .55, pParque = Math.max(0, (p - 2) / 3) * .35;
      const tipo = q < pParque ? 'parque' : q < pParque + pPraca ? 'praca' : 'jardim';
      const larg = tipo === 'parque' ? entre(40, 52) : tipo === 'praca' ? entre(20, 26) : entre(10, 14), prof = tipo === 'parque' ? entre(28, 36) : tipo === 'praca' ? entre(15, 19) : entre(8, 10);
      const lado = R() < .5 ? -1 : 1, meio = entre(Math.max(s0, PARQUE_FIM) + larg / 2, s1 - larg / 2);
      if (meio - larg / 2 < PARQUE_FIM || naRua(meio, larg / 2 + 2)) continue;
      const [cx, cz, dx, dz] = trackAt(meio, lado * (12.6 + prof / 2)), cantos = retangulo(cx, cz, dx, dz, larg, prof);
      if (!serve(cantos, 0)) continue;
      const aqui = (u, w) => [cx + dx * u - dz * w, cz + dz * u + dx * w];
      const nArv = tipo === 'parque' ? 4 : tipo === 'praca' ? 2 : 0; // árvores primeiro, enquanto o terreno ainda está livre
      if (nArv) {
        const mudas = [];
        for (let i = 0; i < 28; i++) { const [x, z] = aqui((R() - .5) * (larg - 6), (R() - .5) * (prof - 5)); mudas.push([x, z, entre(.75, 1.45)]); }
        bosque(mudas, R() < .5 ? 'imbuia' : (salgueiroEm(semente, meio) ? 'salgueiro' : 'imbuia'), nArv + Math.floor(R() * 3));
      }
      verde({tipo, cantos, centro: [cx, cz], rumo: [dx, dz], larg, prof, numero: k * 887 + n++});
    }
  }

  // 1. as casas dos bairros
  for (let f = 0; f < CASAS.length; f++) for (const lado of [-1, 1]) {
    const fila = CASAS[f];
    for (let s = Math.max(s0, PARQUE_FIM) + entre(0, 3); s < s1;) {
      if (f < 2 && ehBairro(s + 5.5) && sorteiaLoja(s + 5.5)) {
        const ocupou = poeLoja(s, lado, fila.recuo + entre(0, 1.5), fila.folga);
        if (ocupou) { s += ocupou + entre(1.5, 4); continue; } // se não coube, o lote recebe uma casa
      }
      const residencial = f < 3 && R() < PREDINHO; // de vez em quando, um predinho no meio das casas
      const larg = residencial ? entre(12, 16) : entre(7, 11), prof = residencial ? entre(10, 12.5) : entre(8, 11.5);
      const meio = s + larg / 2, recuo = fila.recuo + entre(0, 2.5);
      s += larg + entre(2.5, 6.5);
      if (R() >= fila.chance || meio >= s1 || !ehBairro(meio) || (f < 2 && naRua(meio, larg / 2))) continue;
      const [cx, cz, dx, dz] = trackAt(meio, lado * (recuo + prof / 2));
      if (!residencial) { casaEm(cx, cz, dx, dz, larg, prof, fila.folga); continue; }
      const alt = entre(10.6, 14.2), cantos = retangulo(cx, cz, dx, dz, larg, prof), [px, pz] = trackAt(meio), d = Math.hypot(px - cx, pz - cz) || 1;
      if (serve(cantos, fila.folga)) predinho({cantos, centro: [cx, cz], rumo: [dx, dz], frente: [(px - cx) / d, (pz - cz) / d], larg, prof, alt, numero: k * 887 + n++});
    }
  }

  // 2. os prédios: as fachadas junto à pista e as fileiras de trás
  for (let f = 0; f < FILEIRAS.length; f++) for (const lado of [-1, 1]) {
    const fila = FILEIRAS[f];
    for (let s = Math.max(s0, PARQUE_FIM); s < s1;) {
      // no centro, um lote junto à rua também pode virar loja
      if (f < 2 && !ehBairro(s + 6) && sorteiaLoja(s + 6)) {
        const ocupou = poeLoja(s, lado, f ? 31 : 11.2 + entre(0, 1.5), f ? 24 : 0);
        if (ocupou) { s += ocupou + entre(1, 3); continue; } // se não coube, o lote recebe um prédio
      }
      // e de vez em quando uma casa sobrevive entre os prédios
      if (!f && s + 5.5 < s1 && !ehBairro(s + 5.5) && R() < CASA_SOLTA) {
        if (!naRua(s + 5.5, 5)) ergueCasa(s + 5.5, lado, 11.2 + entre(0, 2.5), 0);
        s += 11 + entre(1, 2.5);
        continue;
      }
      const w = entre(...fila.larg), prof = entre(...fila.prof), meio = s + w / 2;
      s += w + entre(...fila.vao);
      const vazio = R() < fila.vazio, noBairro = ehBairro(meio);
      // as ruas transversais só abrem as duas primeiras fileiras: o fundo continua fechado
      if (vazio || meio >= s1 || (noBairro && f < 3) || (f < 2 && naRua(meio, w / 2))) continue;
      const [cx, cz, dx, dz] = trackAt(meio, lado * (fila.dist + prof / 2));
      predio(retangulo(cx, cz, dx, dz, w, prof), fila.torre, fila.folga, noBairro);
    }
  }

  // no fim de cada reta, construções adiante da esquina: sem elas a vista dava em água aberta
  for (const v of viradas) {
    if (v.ini < s0 || v.ini >= s1 || v.ang < 45 || v.ini < PARQUE_FIM) continue;
    const [x, z, dx, dz] = trackAt(v.ini), noBairro = ehBairro(v.ini);
    const emFrente = (a, l) => [x + dx * a - dz * l, z + dz * a + dx * l];
    if (noBairro) for (const adiante of [50, 70, 92, 114]) for (const aoLado of [-72, -57, -42, -27, -12, 12, 27, 42, 57, 72]) {
      const [cx, cz] = emFrente(adiante + entre(-4, 4), aoLado + entre(-2, 2));
      casaEm(cx, cz, -dz, dx, entre(7, 11), entre(8, 11.5), 34);
    }
    for (const adiante of noBairro ? [140, 185, 240, 300] : [58, 92, 132, 180, 235, 300]) for (const aoLado of [-72, -40, -13, 13, 40, 72]) {
      const w = entre(19, 27), prof = entre(15, 24), [cx, cz] = emFrente(adiante + entre(-7, 7), aoLado + entre(-4, 4));
      predio(retangulo(cx, cz, -dz, dx, w, prof), adiante > 120 ? .22 : .05, 34, noBairro);
    }
  }

  // 3. bosques: imbuias e salgueiros crescem juntos, em grupos de uma espécie só. Há mais deles nos bairros
  const nBairro = ehBairro(s0), nBosques = Math.round((nBairro ? 7 : 1) * mult), tentativas = Math.round((nBairro ? 45 : 14) * mult);
  for (let tentativa = 0, falta = nBosques; tentativa < tentativas && falta > 0; tentativa++) {
    const s = entre(s0, s1), lado = R() < .5 ? -1 : 1, quantas = 4 + Math.floor(R() * 4), especie = R() < .5 || s < PARQUE_FIM || !salgueiroEm(semente, s) ? 'imbuia' : 'salgueiro'; // no parque não há salgueiros
    if (ehBairro(s) !== nBairro) continue; // num trecho de divisa, os bosques do bairro não passam para o centro
    const [cx, cz] = trackAt(s, lado * entre(17, 70));
    const mudas = [];
    for (let i = 0; i < 24; i++) { const a = R() * 2 * Math.PI, d = Math.sqrt(R()) * 14; mudas.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, entre(.75, 1.45)]); }
    if (bosque(mudas, especie, quantas)) falta--; // sem espaço para um grupo ali, tenta noutro lugar
  }

  // 4. araucárias: soltas e espalhadas por toda a cidade, uma tentativa em cada fatia do trecho, ora de um lado, ora do outro
  for (let i = 0, nAr = Math.round(ARAUCARIAS * mult); i < nAr; i++) {
    const s = s0 + (i + R()) * (s1 - s0) / nAr, lado = i % 2 ? 1 : -1, perto = R() < .45;
    if (s < PARQUE_FIM) continue; // no parque as araucárias vêm só do passo 5, em menor número
    const [x, z] = trackAt(s, lado * (perto ? entre(12, 34) : entre(34, 150)));
    araucaria(x, z, entre(.75, 1.45));
  }

  // 5. o parque: bosques e araucárias bem mais densos que na cidade
  if (s0 < PARQUE_FIM) {
    const comp = Math.min(s1, PARQUE_FIM) - s0;
    for (let tentativa = 0, falta = Math.ceil(comp / 200 * 5); tentativa < 90 && falta > 0; tentativa++) {
      const s = entre(s0, s0 + comp), lado = R() < .5 ? -1 : 1, quantas = 4 + Math.floor(R() * 4), especie = 'imbuia'; // no Barigui não há salgueiros
      const [cx, cz] = trackAt(s, lado * entre(24, 110)), mudas = [];
      for (let i = 0; i < 24; i++) { const a = R() * 2 * Math.PI, d = Math.sqrt(R()) * 14; mudas.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, entre(.75, 1.45)]); }
      if (bosque(mudas, especie, quantas)) falta--;
    }
    const nAra = Math.ceil(comp / 200 * 16);
    for (let i = 0; i < nAra; i++) { const [x, z] = trackAt(s0 + (i + R()) * comp / nAra, (i % 2 ? 1 : -1) * entre(14, 130)); araucaria(x, z, entre(.75, 1.45)); }
    // ao fundo, do outro lado do lago, o horizonte de prédios de Curitiba: vários grupos de torres altas e médias, bem longe da pista
    for (let g = 0, grupos = Math.ceil(comp / 200 * 5); g < grupos; g++) {
      const sc = entre(s0 - 40, s0 + comp + 40), lado = R() < .5 ? -1 : 1, d = entre(160, 320), quantos = 5 + Math.floor(R() * 4);
      for (let q = 0; q < quantos; q++) {
        const [cx, cz, dx, dz] = trackAt(sc + (q - quantos / 2) * entre(26, 40), lado * (d + entre(-18, 30)));
        const cantos = retangulo(cx, cz, dx, dz, entre(20, 30), entre(16, 24));
        if (serve(cantos, 0)) aceita(cantos, Math.round(R() < .7 ? entre(55, 105) : entre(28, 50)), k * 887 + n++);
      }
    }
    // casas ao longe, na outra margem: pequenos conjuntos de casas curitibanas bem afastados da pista
    for (let g = 0, grupos = Math.ceil(comp / 200 * 30); g < grupos; g++) {
      const sc = entre(s0 - 40, s0 + comp + 140), lado = g % 2 ? 1 : -1, d = entre(115, 260), quantas = 6 + Math.floor(R() * 6);
      for (let q = 0; q < quantas; q++) {
        const [cx, cz, dx, dz] = trackAt(sc + entre(-34, 34), lado * (d + entre(-26, 26)));
        casaEm(cx, cz, R() < .5 ? dx : -dz, R() < .5 ? dz : dx, entre(7, 11), entre(8, 11.5), 0);
      }
    }
    // trechos de floresta fechada: árvores bem mais juntas
    for (const c of florestasDoParque(semente)) {
      const de = Math.max(s0, c - 70), ate = Math.min(s1, c + 70, PARQUE_FIM); if (ate <= de) continue;
      const ladoF = (Math.floor(c) & 1) ? 1 : -1; // a floresta fica só de um lado, longe da pista
      const len = ate - de;
      for (let tentativa = 0, falta = Math.ceil(len / 200 * 34); tentativa < 160 && falta > 0; tentativa++) {
        const s = entre(de, ate), lado = ladoF, quantas = 6 + Math.floor(R() * 6), especie = 'imbuia'; // no Barigui não há salgueiros
        const [cx, cz] = trackAt(s, lado * entre(40, 100)), mudas = [];
        for (let i = 0; i < 28; i++) { const a = R() * 2 * Math.PI, d = Math.sqrt(R()) * 16; mudas.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, entre(.75, 1.45)]); }
        if (bosque(mudas, especie, quantas, true)) falta--;
      }
      const m = Math.ceil(len / 200 * 28);
      for (let i = 0; i < m; i++) { const [x, z] = trackAt(de + (i + R()) * len / m, ladoF * entre(40, 105)); araucaria(x, z, entre(.75, 1.45), true); }
    }
  }
  return travessas;
}
