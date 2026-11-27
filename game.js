// ============================================================================
// BRASIL RACES - Lógica de arrancada 2D pixelada com câmbio manual e RPM
// ============================================================================

// --- Elementos da interface (DOM) ---
const telaCanvas = document.getElementById("tela-jogo");
const contexto = telaCanvas.getContext("2d");

const infoCorrida = document.getElementById("info-corrida");
const infoPontos = document.getElementById("info-pontos");
const botaoTema = document.getElementById("botao-tema");
const mensagemFeedback = document.getElementById("mensagem-feedback");

const telaSobreposicao = document.getElementById("tela-sobreposicao");
const tituloSobreposicao = document.getElementById("titulo-sobreposicao");
const textoSobreposicao = document.getElementById("texto-sobreposicao");
const botaoAcaoPrincipal = document.getElementById("botao-acao-principal");

const valorRpmTexto = document.getElementById("valor-rpm");
const barraRpm = document.getElementById("barra-rpm");
const valorVelocidadeTexto = document.getElementById("valor-velocidade");
const valorMarchaTexto = document.getElementById("valor-marcha");
const barraNitro = document.getElementById("barra-nitro");
const valorNitroTexto = document.getElementById("valor-nitro");

const btnAcelerar = document.getElementById("btn-acelerar");
const btnFreio = document.getElementById("btn-freio");
const btnNitro = document.getElementById("btn-nitro");
const botoesMarcha = document.querySelectorAll(".botao-marcha");

// --- Configurações das 6 corridas (dificuldade progressiva) ---
const TOTAL_CORRIDAS = 6;
const DISTANCIA_PISTA = 4200; // Distância em pixels virtuais até a linha de chegada

const CONFIG_CORRIDAS = [
  { nomeRival: "Rival Treino", corRival: "#ff2a85", velocidadeMaxRival: 165, aceleracaoRival: 36 },
  { nomeRival: "Urbano Noturno", corRival: "#ff9e00", velocidadeMaxRival: 185, aceleracaoRival: 42 },
  { nomeRival: "Avenida Neon", corRival: "#00e5ff", velocidadeMaxRival: 205, aceleracaoRival: 48 },
  { nomeRival: "Circuito Sul", corRival: "#b5179e", velocidadeMaxRival: 222, aceleracaoRival: 54 },
  { nomeRival: "Desafio Turbo", corRival: "#fee440", velocidadeMaxRival: 238, aceleracaoRival: 60 },
  { nomeRival: "Final Engenharia", corRival: "#ff3b3b", velocidadeMaxRival: 252, aceleracaoRival: 66 }
];

// --- Relação de marchas (velocidade máxima em km/h e multiplicador de torque) ---
// Marchas baixas têm mais torque (força para arrancar); marchas altas atingem mais velocidade.
const DADOS_MARCHAS = {
  0: { velMax: 0, torque: 0 },     // Neutro (N)
  1: { velMax: 65, torque: 2.35 },
  2: { velMax: 115, torque: 1.85 },
  3: { velMax: 168, torque: 1.45 },
  4: { velMax: 218, torque: 1.15 },
  5: { velMax: 275, torque: 0.92 }
};

// --- Estado global do jogo ---
let estadoJogo = {
  faseAtual: 1,
  pontuacao: 0,
  tempoInicioTotal: 0,
  rodando: false,
  jogoFinalizado: false,
  motorQuebrado: false,
  tempoCorteGiro: 0,
  menosAnimacao: window.matchMedia("(prefers-reduced-motion: reduce)").matches
};

// --- Estado do carro do jogador (carro popular branco) ---
let jogador = {
  distancia: 0,
  velocidade: 0, // km/h
  marcha: 0,     // 0 = Neutro, 1 a 5 = Marchas
  rpm: 1000,     // 1000 a 8000 RPM
  nitro: 100,    // 0 a 100%
  usandoNitro: false
};

// --- Estado do carro rival ---
let rival = {
  distancia: 0,
  velocidade: 0
};

// --- Controles pressionados ---
let controles = {
  acelerando: false,
  freiando: false,
  nitro: false
};

// --- Elementos decorativos do cenário noturno neon ---
const prediosFundo = [
  { x: 40, largura: 70, altura: 130, corNeon: "#00e5ff" },
  { x: 140, largura: 90, altura: 165, corNeon: "#ff2a85" },
  { x: 260, largura: 65, altura: 115, corNeon: "#b5179e" },
  { x: 360, largura: 100, altura: 175, corNeon: "#00e5ff" },
  { x: 500, largura: 80, altura: 140, corNeon: "#ffd000" },
  { x: 610, largura: 95, altura: 160, corNeon: "#ff2a85" },
  { x: 730, largura: 75, altura: 125, corNeon: "#00e5ff" }
];

let ultimoTempoFrame = 0;

// ============================================================================
// CONTRATO DE COMUNICAÇÃO COM O PORTAL (vrgame)
// ============================================================================
function avisarPortalPronto() {
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
}

function avisarPortalRedimensionamento() {
  const alturaDocumento = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: alturaDocumento }, "*");
}

function avisarPortalFim(pontos, maximo, tempoMs) {
  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: pontos,
      maxScore: maximo,
      timeMs: Math.round(tempoMs),
      detail: { jogo: "brasil-races" }
    },
    "*"
  );
}

window.addEventListener("message", (evento) => {
  const dados = evento.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme") {
    const tema = dados.theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", tema);
  }

  if (dados.type === "vrgame:fullscreen") {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    setTimeout(avisarPortalRedimensionamento, 150);
  }
});

window.addEventListener("resize", avisarPortalRedimensionamento);

// ============================================================================
// FUNÇÕES DE INTERFACE E FEEDBACK EDUCATIVO
// ============================================================================
function definirFeedback(texto, tipo = "normal") {
  mensagemFeedback.textContent = texto;
  if (tipo === "sucesso") {
    mensagemFeedback.style.borderColor = "var(--cor-verde)";
  } else if (tipo === "erro") {
    mensagemFeedback.style.borderColor = "var(--cor-vermelho)";
  } else {
    mensagemFeedback.style.borderColor = "var(--cor-borda)";
  }
}

function alternarTemaManual() {
  const atual = document.documentElement.getAttribute("data-theme");
  const proximo = atual === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", proximo);
  avisarPortalRedimensionamento();
}

function atualizarPainelHTML() {
  // Atualiza texto e barra de RPM (1000 a 8000 RPM)
  const rpmArredondado = Math.round(jogador.rpm);
  valorRpmTexto.textContent = `${rpmArredondado} RPM`;

  const porcentagemRpm = Math.min(100, Math.max(0, ((jogador.rpm - 1000) / 7000) * 100));
  barraRpm.style.width = `${porcentagemRpm}%`;

  // Atualiza velocidade, marcha e nitro
  valorVelocidadeTexto.textContent = Math.round(jogador.velocidade);
  valorMarchaTexto.textContent = jogador.marcha === 0 ? "N" : String(jogador.marcha);

  const nitroArredondado = Math.round(jogador.nitro);
  barraNitro.style.width = `${nitroArredondado}%`;
  valorNitroTexto.textContent = `${nitroArredondado}%`;

  // Destaca o botão da marcha engatada
  botoesMarcha.forEach((botao) => {
    const m = Number(botao.dataset.marcha);
    botao.classList.toggle("ativa", m === jogador.marcha);
  });

  infoCorrida.textContent = `Corrida ${estadoJogo.faseAtual}/${TOTAL_CORRIDAS}`;
  infoPontos.textContent = `${estadoJogo.pontuacao} pts`;
}

// ============================================================================
// MECÂNICA DE TROCA DE MARCHAS E FÍSICA DO MOTOR
// ============================================================================
function trocarMarcha(novaMarcha) {
  if (!estadoJogo.rodando || estadoJogo.motorQuebrado) return;
  if (novaMarcha < 1 || novaMarcha > 5) return;
  if (novaMarcha === jogador.marcha) return;

  const marchaAnterior = jogador.marcha;
  const porcentagemRpm = ((jogador.rpm - 1000) / 7000) * 100;

  // Avalia a qualidade da troca de marcha (conceito de engenharia mecânica)
  if (marchaAnterior === 0 && novaMarcha === 1) {
    definirFeedback("1ª marcha engatada! Use o torque alto para arrancar.", "normal");
  } else if (novaMarcha > marchaAnterior + 1) {
    // Pulou marchas (ex: da 1ª direto para a 4ª)
    jogador.velocidade *= 0.85;
    definirFeedback(
      "Você pulou marchas! O motor perdeu rotação e torque para empurrar o carro.",
      "erro"
    );
  } else if (novaMarcha > marchaAnterior) {
    // Subindo marcha (1 -> 2 -> 3 -> 4 -> 5)
    if (porcentagemRpm >= 70 && porcentagemRpm <= 88) {
      // Troca perfeita na faixa verde!
      jogador.velocidade += 12;
      estadoJogo.pontuacao += 25;
      definirFeedback(
        "Troca perfeita na faixa verde! Você aproveitou o pico de potência do motor (+25 pts).",
        "sucesso"
      );
    } else if (porcentagemRpm < 70) {
      // Trocou cedo demais
      jogador.velocidade *= 0.93;
      definirFeedback(
        "Trocou cedo demais! Em baixa rotação o motor ainda não tem força suficiente.",
        "erro"
      );
    } else {
      // Trocou já no corte de giro
      definirFeedback(
        "Troca no limite! Cuidado: segurar no vermelho superaquece e quebra o motor.",
        "erro"
      );
    }
  } else {
    // Reduzindo marcha
    definirFeedback(`Reduziu para ${novaMarcha}ª marcha: mais torque, porém menor velocidade final.`, "normal");
  }

  jogador.marcha = novaMarcha;

  // Recalcula o RPM proporcional à nova relação de marcha
  const velMaxNova = DADOS_MARCHAS[novaMarcha].velMax;
  const proporcaoVel = Math.min(1, jogador.velocidade / velMaxNova);
  jogador.rpm = 1200 + proporcaoVel * 5800;

  // Se reduziu marcha em velocidade muito alta, o giro dispara
  if (jogador.velocidade > velMaxNova * 1.08) {
    jogador.rpm = 7850;
    definirFeedback("Redução brusca! A rotação disparou para o vermelho.", "erro");
  }
}

function atualizarFisica(dt) {
  if (!estadoJogo.rodando) return;

  const configFase = CONFIG_CORRIDAS[estadoJogo.faseAtual - 1];

  // --- 1. Lógica do Carro do Jogador ---
  const dadosMarchaAtual = DADOS_MARCHAS[jogador.marcha];
  const bonusNitro = controles.nitro && jogador.nitro > 0 && jogador.marcha > 0 ? 1.55 : 1.0;

  if (bonusNitro > 1.0) {
    jogador.usandoNitro = true;
    jogador.nitro = Math.max(0, jogador.nitro - 28 * dt);
  } else {
    jogador.usandoNitro = false;
  }

  if (jogador.marcha === 0) {
    // Em Neutro: acelerar sobe o giro livremente, mas o carro não sai do lugar
    if (controles.acelerando) {
      jogador.rpm = Math.min(8000, jogador.rpm + 5200 * dt);
    } else {
      jogador.rpm = Math.max(1000, jogador.rpm - 4000 * dt);
    }
    jogador.velocidade = Math.max(0, jogador.velocidade - 35 * dt);
  } else {
    // Com marcha engatada
    if (controles.acelerando) {
      const aceleracaoBase = 34 * dadosMarchaAtual.torque * bonusNitro;
      const limiteVel = dadosMarchaAtual.velMax * (jogador.usandoNitro ? 1.08 : 1.0);

      if (jogador.velocidade < limiteVel) {
        jogador.velocidade += aceleracaoBase * dt;
      } else {
        // Chegou no limite físico daquela marcha: o motor começa a cortar giro
        jogador.velocidade = Math.max(limiteVel, jogador.velocidade - 10 * dt);
      }
    } else {
      // Desaceleração natural (freio motor e resistência do ar)
      jogador.velocidade = Math.max(0, jogador.velocidade - 24 * dt);
    }

    if (controles.freiando) {
      jogador.velocidade = Math.max(0, jogador.velocidade - 95 * dt);
    }

    // Calcula o RPM com base na velocidade atual em relação ao limite da marcha
    const razaoVelocidade = jogador.velocidade / dadosMarchaAtual.velMax;
    let rpmAlvo = 1100 + razaoVelocidade * 6400;

    if (controles.acelerando && razaoVelocidade >= 0.96) {
      rpmAlvo += 550; // Empurra para a zona vermelha de corte
    }

    jogador.rpm += (rpmAlvo - jogador.rpm) * Math.min(1, 10 * dt);
  }

  // Verifica se está na zona vermelha de corte de giro (acima de 7150 RPM = 88%)
  if (jogador.rpm >= 7150 && controles.acelerando) {
    estadoJogo.tempoCorteGiro += dt;
    if (estadoJogo.tempoCorteGiro >= 1.35) {
      // Motor quebrou por excesso de rotação!
      encerrarCorrida(
        false,
        "Motor quebrado por corte de giro! Você manteve a rotação na faixa vermelha por muito tempo sem subir a marcha."
      );
      return;
    }
  } else {
    estadoJogo.tempoCorteGiro = Math.max(0, estadoJogo.tempoCorteGiro - dt * 1.5);
  }

  // Avança a posição do jogador na pista
  jogador.distancia += jogador.velocidade * 1.45 * dt;

  // --- 2. Lógica do Carro Rival ---
  if (rival.velocidade < configFase.velocidadeMaxRival) {
    rival.velocidade += configFase.aceleracaoRival * dt;
  }
  rival.distancia += rival.velocidade * 1.45 * dt;

  // --- 3. Verifica linha de chegada ---
  if (jogador.distancia >= DISTANCIA_PISTA) {
    const bonusVitoria = 100 + estadoJogo.faseAtual * 20;
    estadoJogo.pontuacao += bonusVitoria;
    encerrarCorrida(
      true,
      `Você venceu ${configFase.nomeRival}! Boa gestão de torque e trocas de marcha (+${bonusVitoria} pts).`
    );
  } else if (rival.distancia >= DISTANCIA_PISTA) {
    encerrarCorrida(
      false,
      `${configFase.nomeRival} cruzou primeiro! Tente trocar as marchas na faixa verde para aproveitar melhor a potência.`
    );
  }
}

// ============================================================================
// CONTROLE DE CORRIDAS E TELAS
// ============================================================================
function iniciarCorrida() {
  if (estadoJogo.faseAtual === 1 && estadoJogo.pontuacao === 0) {
    estadoJogo.tempoInicioTotal = performance.now();
  }

  jogador = {
    distancia: 0,
    velocidade: 0,
    marcha: 1, // Já começa engatado na 1ª marcha para facilitar a largada
    rpm: 1200,
    nitro: 100,
    usandoNitro: false
  };

  rival = {
    distancia: 0,
    velocidade: 0
  };

  estadoJogo.rodando = true;
  estadoJogo.motorQuebrado = false;
  estadoJogo.tempoCorteGiro = 0;

  telaSobreposicao.classList.add("oculta");
  const configFase = CONFIG_CORRIDAS[estadoJogo.faseAtual - 1];
  definirFeedback(
    `Corrida ${estadoJogo.faseAtual}/6 contra ${configFase.nomeRival}: Acelere (↑) e troque na faixa verde!`,
    "normal"
  );
  avisarPortalRedimensionamento();
}

function encerrarCorrida(venceu, explicacao) {
  estadoJogo.rodando = false;
  estadoJogo.motorQuebrado = !venceu && estadoJogo.tempoCorteGiro >= 1.35;

  atualizarPainelHTML();
  desenharCena();

  if (venceu) {
    if (estadoJogo.faseAtual < TOTAL_CORRIDAS) {
      tituloSobreposicao.textContent = `Vitória na Corrida ${estadoJogo.faseAtual}!`;
      textoSobreposicao.textContent = explicacao;
      botaoAcaoPrincipal.textContent = `Ir para Corrida ${estadoJogo.faseAtual + 1}`;
      estadoJogo.faseAtual += 1;
    } else {
      // Concluiu todas as 6 corridas!
      estadoJogo.jogoFinalizado = true;
      const tempoTotal = performance.now() - estadoJogo.tempoInicioTotal;
      const pontuacaoMaxima = 1500;

      tituloSobreposicao.textContent = "Campeão do Brasil Races!";
      textoSobreposicao.textContent = `Parabéns! Você completou as 6 corridas com ${estadoJogo.pontuacao} pontos e dominou o câmbio manual.`;
      botaoAcaoPrincipal.textContent = "Jogar Novamente";

      avisarPortalFim(estadoJogo.pontuacao, pontuacaoMaxima, tempoTotal);
    }
  } else {
    // Derrota (rival chegou antes ou motor quebrou)
    tituloSobreposicao.textContent = estadoJogo.motorQuebrado ? "Motor Quebrado!" : "Você Perdeu a Corrida!";
    textoSobreposicao.textContent = explicacao;
    botaoAcaoPrincipal.textContent = `Tentar Corrida ${estadoJogo.faseAtual} Novamente`;
  }

  telaSobreposicao.classList.remove("oculta");
  avisarPortalRedimension/*
 * MODELO DE JOGO — Jogos VR
 * -------------------------
 * Este arquivo é seu. Troque a lógica, o placar e as regras.
 * O que NÃO deve mudar é o contrato com o portal, explicado abaixo.
 */
(function () {
  "use strict";

  // 1. Configuração: mude à vontade.
  var CONFIG = {
    rounds: 10,
    title: "Clique no Alvo",
  };

  var state = {
    score: 0,
    round: 0,
    startedAt: null,
    finished: false,
    timerId: null,
  };

  var els = {
    board: document.getElementById("board"),
    score: document.getElementById("score"),
    total: document.getElementById("total"),
    timer: document.getElementById("timer"),
    hint: document.getElementById("start-hint"),
    restart: document.getElementById("restart"),
    result: document.getElementById("result"),
    resultText: document.getElementById("result-text"),
    playAgain: document.getElementById("play-again"),
  };

  // 2. Avisa o portal que o jogo carregou.
  window.parent.postMessage({ type: "vrgame:ready" }, "*");

  function formatTime(ms) {
    return (ms / 1000).toFixed(1).replace(".", ",") + "s";
  }

  function startTimer() {
    if (state.startedAt) return;
    state.startedAt = Date.now();
    state.timerId = window.setInterval(function () {
      els.timer.textContent = formatTime(Date.now() - state.startedAt);
    }, 100);
  }

  function stopTimer() {
    if (state.timerId) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function spawnTarget() {
    var old = els.board.querySelector(".target");
    if (old) old.remove();

    var size = 64;
    var maxX = Math.max(0, els.board.clientWidth - size - 8);
    var maxY = Math.max(0, els.board.clientHeight - size - 8);

    var button = document.createElement("button");
    button.type = "button";
    button.className = "target";
    button.setAttribute("aria-label", "Alvo " + (state.round + 1));
    button.style.left = 4 + Math.random() * maxX + "px";
    button.style.top = 4 + Math.random() * maxY + "px";
    button.addEventListener("click", hitTarget);
    els.board.appendChild(button);
    button.focus();
  }

  function hitTarget() {
    if (state.finished) return;
    startTimer();

    state.score += 1;
    state.round += 1;
    els.score.textContent = String(state.score);

    if (state.round >= CONFIG.rounds) {
      finish();
      return;
    }

    spawnTarget();
  }

  function finish() {
    state.finished = true;
    stopTimer();
    var timeMs = state.startedAt ? Date.now() - state.startedAt : 0;

    els.result.hidden = false;
    els.resultText.textContent =
      "Você acertou " +
      state.score +
      " de " +
      CONFIG.rounds +
      " alvos em " +
      formatTime(timeMs) +
      ".";

    // 3. Avisa o portal que a partida terminou e envia o resultado.
    window.parent.postMessage(
      {
        type: "vrgame:finish",
        score: state.score,
        maxScore: CONFIG.rounds,
        timeMs: timeMs,
        detail: { mode: "template" },
      },
      "*"
    );
  }

  function reset() {
    stopTimer();
    state.score = 0;
    state.round = 0;
    state.startedAt = null;
    state.finished = false;
    els.score.textContent = "0";
    els.timer.textContent = "0,0s";
    els.result.hidden = true;
    els.hint.hidden = false;
    els.total.textContent = String(CONFIG.rounds);

    var old = els.board.querySelector(".target");
    if (old) old.remove();
  }

  // 4. O portal avisa se o tema é claro ou escuro.
  function applyTheme(theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
    }
  }

  // Na nova aba não existe portal: ?theme= > localStorage > preferência do sistema.
  function preferredTheme() {
    try {
      var fromQuery = new URLSearchParams(window.location.search).get("theme");
      if (fromQuery === "dark" || fromQuery === "light") return fromQuery;
    } catch (error) {
      // URLSearchParams indisponível: segue para a próxima opção
    }

    try {
      var saved = window.localStorage.getItem("theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch (error) {
      // armazenamento bloqueado: usa a preferência do sistema
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  var lastHeight = 0;

  function reportHeight() {
    var height = Math.ceil(document.body.getBoundingClientRect().height);
    if (Math.abs(height - lastHeight) < 4) return;
    lastHeight = height;
    window.parent.postMessage({ type: "vrgame:resize", height: height }, "*");
  }

  window.addEventListener("message", function (event) {
    if (!event.data) return;

    if (event.data.type === "vrgame:theme") {
      applyTheme(event.data.theme);
    }

    if (event.data.type === "vrgame:fullscreen") {
      document.documentElement.classList.toggle(
        "is-fullscreen",
        Boolean(event.data.fullscreen)
      );
    }
  });

  els.board.addEventListener("pointerdown", function () {
    if (state.round === 0 && !state.finished) {
      els.hint.hidden = true;
      spawnTarget();
    }
  });

  els.restart.addEventListener("click", reset);
  els.playAgain.addEventListener("click", reset);

  applyTheme(preferredTheme());

  if (window.self === window.top) {
    document.documentElement.classList.add("is-standalone");
  }

  window.addEventListener("storage", function (event) {
    if (event.key === "theme") applyTheme(event.newValue);
  });

  window.addEventListener("resize", reportHeight);
  if ("ResizeObserver" in window) {
    new ResizeObserver(reportHeight).observe(document.body);
  }
  window.requestAnimationFrame(reportHeight);

  els.total.textContent = String(CONFIG.rounds);
  document.getElementById("title").textContent = CONFIG.title;
})();
amento();
}

// ============================================================================
// RENDERIZAÇÃO 2D EM ESTILO PIXEL ART (ESTILO SUPER MARIO VISTO DE LADO)
// ============================================================================
function desenharRetanguloPixel(x, y, largura, altura, cor) {
  contexto.fillStyle = cor;
  contexto.fillRect(Math.round(x), Math.round(y), Math.round(largura), Math.round(altura));
}

function desenharCarroPixel(x, y, corCarroceria, ehJogador, usandoNitro, motorQuebrado) {
  // Sombra embaixo do carro
  desenharRetanguloPixel(x + 6, y + 34, 84, 6, "rgba(0, 0, 0, 0.55)");

  // Chama do nitro saindo do escapamento traseiro
  if (usandoNitro && !motorQuebrado) {
    const tamanhoChama = estadoJogo.menosAnimacao ? 22 : 18 + Math.random() * 14;
    desenharRetanguloPixel(x - tamanhoChama, y + 24, tamanhoChama, 8, "#00e5ff");
    desenharRetanguloPixel(x - tamanhoChama * 0.6, y + 26, tamanhoChama * 0.6, 4, "#ffffff");
  }

  // Carroceria estilo hatch quadrado brasileiro clássico (visto de lado)
  // Parte inferior da carroceria
  desenharRetanguloPixel(x + 4, y + 14, 88, 18, corCarroceria);
  // Teto quadrado característico
  desenharRetanguloPixel(x + 12, y + 2, 54, 14, corCarroceria);

  // Detalhe de faixa lateral
  const corFaixa = ehJogador ? "#00e5ff" : "#111111";
  desenharRetanguloPixel(x + 6, y + 22, 84, 3, corFaixa);

  // Janelas laterais escuras
  desenharRetanguloPixel(x + 16, y + 5, 20, 9, "#1b263b");
  desenharRetanguloPixel(x + 40, y + 5, 20, 9, "#1b263b");

  // Para-choques dianteiro e traseiro
  desenharRetanguloPixel(x, y + 24, 6, 8, "#2b2d42");
  desenharRetanguloPixel(x + 90, y + 24, 6, 8, "#2b2d42");

  // Farol dianteiro (amarelo/neon) e lanterna traseira (vermelha)
  desenharRetanguloPixel(x + 90, y + 16, 4, 6, "#fff3b0");
  desenharRetanguloPixel(x + 2, y + 16, 4, 6, "#ff3b3b");

  // Luz neon embaixo do carro (clima urbano noturno)
  const corNeonEmbaixo = ehJogador ? "rgba(0, 229, 255, 0.45)" : "rgba(255, 42, 133, 0.45)";
  desenharRetanguloPixel(x + 14, y + 32, 68, 3, corNeonEmbaixo);

  // Rodas pixeladas com calota
  const giroRoda = Math.floor(jogador.distancia / 12) % 2 === 0;
  desenharRodaPixel(x + 16, y + 26, giroRoda);
  desenharRodaPixel(x + 66, y + 26, giroRoda);

  // Fumaça saindo do capô se o motor quebrou
  if (motorQuebrado) {
    desenharRetanguloPixel(x + 72, y - 6, 12, 10, "#9e9e9e");
    desenharRetanguloPixel(x + 64, y - 14, 16, 10, "#bdbdbd");
  }
}

function desenharRodaPixel(x, y, alternarPixel) {
  desenharRetanguloPixel(x, y, 16, 16, "#141414");
  desenharRetanguloPixel(x + 4