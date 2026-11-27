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
  velocidade: 0,
  marcha: 0,
  rpm: 1000,
  nitro: 100,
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
  const rpmArredondado = Math.round(jogador.rpm);
  valorRpmTexto.textContent = `${rpmArredondado} RPM`;

  const porcentagemRpm = Math.min(100, Math.max(0, ((jogador.rpm - 1000) / 7000) * 100));
  barraRpm.style.width = `${porcentagemRpm}%`;

  valorVelocidadeTexto.textContent = Math.round(jogador.velocidade);
  valorMarchaTexto.textContent = jogador.marcha === 0 ? "N" : String(jogador.marcha);

  const nitroArredondado = Math.round(jogador.nitro);
  barraNitro.style.width = `${nitroArredondado}%`;
  valorNitroTexto.textContent = `${nitroArredondado}%`;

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

  if (marchaAnterior === 0 && novaMarcha === 1) {
    definirFeedback("1ª marcha engatada! Use o torque alto para arrancar.", "normal");
  } else if (novaMarcha > marchaAnterior + 1) {
    jogador.velocidade *= 0.85;
    definirFeedback(
      "Você pulou marchas! O motor perdeu rotação e torque para empurrar o carro.",
      "erro"
    );
  } else if (novaMarcha > marchaAnterior) {
    if (porcentagemRpm >= 70 && porcentagemRpm <= 88) {
      jogador.velocidade += 12;
      estadoJogo.pontuacao += 25;
      definirFeedback(
        "Troca perfeita na faixa verde! Você aproveitou o pico de potência do motor (+25 pts).",
        "sucesso"
      );
    } else if (porcentagemRpm < 70) {
      jogador.velocidade *= 0.93;
      definirFeedback(
        "Trocou cedo demais! Em baixa rotação o motor ainda não tem força suficiente.",
        "erro"
      );
    } else {
      definirFeedback(
        "Troca no limite! Cuidado: segurar no vermelho superaquece e quebra o motor.",
        "erro"
      );
    }
  } else {
    definirFeedback(`Reduziu para ${novaMarcha}ª marcha: mais torque, porém menor velocidade final.`, "normal");
  }

  jogador.marcha = novaMarcha;

  const velMaxNova = DADOS_MARCHAS[novaMarcha].velMax;
  const proporcaoVel = Math.min(1, jogador.velocidade / velMaxNova);
  jogador.rpm = 1200 + proporcaoVel * 5800;

  if (jogador.velocidade > velMaxNova * 1.08) {
    jogador.rpm = 7850;
    definirFeedback("Redução brusca! A rotação disparou para o vermelho.", "erro");
  }
}

function atualizarFisica(dt) {
  if (!estadoJogo.rodando) return;

  const configFase = CONFIG_CORRIDAS[estadoJogo.faseAtual - 1];
  const dadosMarchaAtual = DADOS_MARCHAS[jogador.marcha];
  const bonusNitro = controles.nitro && jogador.nitro > 0 && jogador.marcha > 0 ? 1.55 : 1.0;

  if (bonusNitro > 1.0) {
    jogador.usandoNitro = true;
    jogador.nitro = Math.max(0, jogador.nitro - 28 * dt);
  } else {
    jogador.usandoNitro = false;
  }

  if (jogador.marcha === 0) {
    if (controles.acelerando) {
      jogador.rpm = Math.min(8000, jogador.rpm + 5200 * dt);
    } else {
      jogador.rpm = Math.max(1000, jogador.rpm - 4000 * dt);
    }
    jogador.velocidade = Math.max(0, jogador.velocidade - 35 * dt);
  } else {
    if (controles.acelerando) {
      const aceleracaoBase = 34 * dadosMarchaAtual.torque * bonusNitro;
      const limiteVel = dadosMarchaAtual.velMax * (jogador.usandoNitro ? 1.08 : 1.0);

      if (jogador.velocidade < limiteVel) {
        jogador.velocidade += aceleracaoBase * dt;
      } else {
        jogador.velocidade = Math.max(limiteVel, jogador.velocidade - 10 * dt);
      }
    } else {
      jogador.velocidade = Math.max(0, jogador.velocidade - 24 * dt);
    }

    if (controles.freiando) {
      jogador.velocidade = Math.max(0, jogador.velocidade - 95 * dt);
    }

    const razaoVelocidade = jogador.velocidade / dadosMarchaAtual.velMax;
    let rpmAlvo = 1100 + razaoVelocidade * 6400;

    if (controles.acelerando && razaoVelocidade >= 0.96) {
      rpmAlvo += 550;
    }

    jogador.rpm += (rpmAlvo - jogador.rpm) * Math.min(1, 10 * dt);
  }

  if (jogador.rpm >= 7150 && controles.acelerando) {
    estadoJogo.tempoCorteGiro += dt;
    if (estadoJogo.tempoCorteGiro >= 1.35) {
      encerrarCorrida(
        false,
        "Motor quebrado por corte de giro! Você manteve a rotação na faixa vermelha por muito tempo sem subir a marcha."
      );
      return;
    }
  } else {
    estadoJogo.tempoCorteGiro = Math.max(0, estadoJogo.tempoCorteGiro - dt * 1.5);
  }

  jogador.distancia += jogador.velocidade * 1.45 * dt;

  if (rival.velocidade < configFase.velocidadeMaxRival) {
    rival.velocidade += configFase.aceleracaoRival * dt;
  }
  rival.distancia += rival.velocidade * 1.45 * dt;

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
function acionarBotaoMenuPrincipal() {
  if (estadoJogo.jogoFinalizado) {
    estadoJogo.faseAtual = 1;
    estadoJogo.pontuacao = 0;
    estadoJogo.jogoFinalizado = false;
  }
  iniciarCorrida();
}

function iniciarCorrida() {
  if (estadoJogo.faseAtual === 1 && estadoJogo.pontuacao === 0) {
    estadoJogo.tempoInicioTotal = performance.now();
  }

  jogador = {
    distancia: 0,
    velocidade: 0,
    marcha: 1,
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
      estadoJogo.jogoFinalizado = true;
      const tempoTotal = performance.now() - estadoJogo.tempoInicioTotal;
      const pontuacaoMaxima = 1500;

      tituloSobreposicao.textContent = "Campeão do Brasil Races!";
      textoSobreposicao.textContent = `Parabéns! Você completou as 6 corridas com ${estadoJogo.pontuacao} pontos e dominou o câmbio manual.`;
      botaoAcaoPrincipal.textContent = "Jogar Novamente";

      avisarPortalFim(estadoJogo.pontuacao, pontuacaoMaxima, tempoTotal);
    }
  } else {
    tituloSobreposicao.textContent = estadoJogo.motorQuebrado ? "Motor Quebrado!" : "Você Perdeu a Corrida!";
    textoSobreposicao.textContent = explicacao;
    botaoAcaoPrincipal.textContent = `Tentar Corrida ${estadoJogo.faseAtual} Novamente`;
  }

  telaSobreposicao.classList.remove("oculta");
  botaoAcaoPrincipal.focus();
  avisarPortalRedimensionamento();
}

// ============================================================================
// RENDERIZAÇÃO 2D EM ESTILO PIXEL ART
// ============================================================================
function desenharRetanguloPixel(x, y, largura, altura, cor) {
  contexto.fillStyle = cor;
  contexto.fillRect(Math.round(x), Math.round(y), Math.round(largura), Math.round(altura));
}

function desenharCarroPixel(x, y, corCarroceria, ehJogador, usandoNitro, motorQuebrado) {
  desenharRetanguloPixel(x + 6, y + 34, 84, 6, "rgba(0, 0, 0, 0.55)");

  if (usandoNitro && !motorQuebrado) {
    const tamanhoChama = estadoJogo.menosAnimacao ? 22 : 18 + Math.random() * 14;
    desenharRetanguloPixel(x - tamanhoChama, y + 24, tamanhoChama, 8, "#00e5ff");
    desenharRetanguloPixel(x - tamanhoChama * 0.6, y + 26, tamanhoChama * 0.6, 4, "#ffffff");
  }

  desenharRetanguloPixel(x + 4, y + 14, 88, 18, corCarroceria);
  desenharRetanguloPixel(x + 12, y + 2, 54, 14, corCarroceria);

  const corFaixa = ehJogador ? "#00e5ff" : "#111111";
  desenharRetanguloPixel(x + 6, y + 22, 84, 3, corFaixa);

  desenharRetanguloPixel(x + 16, y + 5, 20, 9, "#1b263b");
  desenharRetanguloPixel(x + 40, y + 5, 20, 9, "#1b263b");

  desenharRetanguloPixel(x, y + 24, 6, 8, "#2b2d42");
  desenharRetanguloPixel(x + 90, y + 24, 6, 8, "#2b2d42");

  desenharRetanguloPixel(x + 90, y + 16, 4, 6, "#fff3b0");
  desenharRetanguloPixel(x + 2, y + 16, 4, 6, "#ff3b3b");

  const corNeonEmbaixo = ehJogador ? "rgba(0, 229, 255, 0.45)" : "rgba(255, 42, 133, 0.45)";
  desenharRetanguloPixel(x + 14, y + 32, 68, 3, corNeonEmbaixo);

  const giroRoda = Math.floor(jogador.distancia / 12) % 2 === 0;
  desenharRodaPixel(x + 16, y + 26, giroRoda);
  desenharRodaPixel(x + 66, y + 26, giroRoda);

  if (motorQuebrado) {
    desenharRetanguloPixel(x + 72, y - 6, 12, 10, "#9e9e9e");
    desenharRetanguloPixel(x + 64, y - 14, 16, 10, "#bdbdbd");
  }
}

function desenharRodaPixel(x, y, alternarPixel) {
  desenharRetanguloPixel(x, y, 16, 16, "#141414");
  desenharRetanguloPixel(x + 4, y + 4, 8, 8, "#ced4da");
  if (alternarPixel) {
    desenharRetanguloPixel(x + 7, y + 4, 2, 8, "#495057");
  } else {
    desenharRetanguloPixel(x + 4, y + 7, 8, 2, "#495057");
  }
}

function desenharCena() {
  const largura = telaCanvas.width;

  desenharRetanguloPixel(0, 0, largura, 185, "#090c16");
  desenharRetanguloPixel(680, 26, 28, 28, "#f8f9fa");
  desenharRetanguloPixel(686, 30, 6, 6, "#dee2e6");

  const deslocamentoPredios = jogador.distancia * 0.25;
  prediosFundo.forEach((predio) => {
    const posX = ((predio.x - deslocamentoPredios) % (largura + 120) + (largura + 120)) % (largura + 120) - 100;
    const posY = 185 - predio.altura;

    desenharRetanguloPixel(posX, posY, predio.largura, predio.altura, "#13192b");
    desenharRetanguloPixel(posX, posY, predio.largura, 4, predio.corNeon);

    for (let jY = posY + 14; jY < 170; jY += 20) {
      for (let jX = posX + 10; jX < posX + predio.largura - 14; jX += 18) {
        desenharRetanguloPixel(jX, jY, 8, 10, "#2b3a67");
      }
    }
  });

  desenharRetanguloPixel(0, 180, largura, 16, "#1f273d");
  const deslocamentoMuro = Math.floor(jogador.distancia) % 64;
  for (let x = -deslocamentoMuro; x < largura; x += 64) {
    desenharRetanguloPixel(x, 185, 32, 4, "#ff2a85");
  }

  desenharRetanguloPixel(0, 196, largura, 104, "#181a20");

  const deslocamentoAsfalto = Math.floor(jogador.distancia) % 80;
  for (let x = -deslocamentoAsfalto; x < largura; x += 80) {
    desenharRetanguloPixel(x, 246, 44, 4, "#e9ecef");
  }

  const distanciaRestante = DISTANCIA_PISTA - jogador.distancia;
  if (distanciaRestante < 720) {
    const posXChegada = 110 + distanciaRestante;
    for (let linha = 0; linha < 13; linha++) {
      for (let coluna = 0; coluna < 3; coluna++) {
        const corQuad = (linha + coluna) % 2 === 0 ? "#ffffff" : "#111111";
        desenharRetanguloPixel(posXChegada + coluna * 8, 196 + linha * 8, 8, 8, corQuad);
      }
    }
  }

  const configFase = CONFIG_CORRIDAS[estadoJogo.faseAtual - 1];
  const posXJogador = 110;
  const diferencaDistancia = rival.distancia - jogador.distancia;
  const posXRival = posXJogador + diferencaDistancia;

  if (posXRival > -120 && posXRival < largura + 120) {
    desenharCarroPixel(posXRival, 194, configFase.corRival, false, false, false);
  }

  desenharCarroPixel(
    posXJogador,
    244,
    "#f8f9fa",
    true,
    jogador.usandoNitro,
    estadoJogo.motorQuebrado
  );

  desenharRetanguloPixel(20, 12, 220, 10, "rgba(0, 0, 0, 0.6)");
  const progressoJogador = Math.min(1, jogador.distancia / DISTANCIA_PISTA);
  const progressoRival = Math.min(1, rival.distancia / DISTANCIA_PISTA);
  desenharRetanguloPixel(20 + progressoRival * 212, 12, 8, 10, configFase.corRival);
  desenharRetanguloPixel(20 + progressoJogador * 212, 12, 8, 10, "#ffffff");
}

// ============================================================================
// LOOP PRINCIPAL DO JOGO
// ============================================================================
function cicloPrincipal(tempoAtual) {
  if (!ultimoTempoFrame) ultimoTempoFrame = tempoAtual;
  const dt = Math.min(0.05, (tempoAtual - ultimoTempoFrame) / 1000);
  ultimoTempoFrame = tempoAtual;

  atualizarFisica(dt);
  atualizarPainelHTML();
  desenharCena();

  requestAnimationFrame(cicloPrincipal);
}

// ============================================================================
// EVENTOS DE TECLADO E TOQUE NA TELA
// ============================================================================
window.addEventListener("keydown", (evento) => {
  const codigo = evento.code;
  const tecla = evento.key;

  // Se o menu estiver aberto, Enter ou Espaço inicia a corrida
  if (!telaSobreposicao.classList.contains("oculta")) {
    if (codigo === "Enter" || codigo === "NumpadEnter" || codigo === "Space") {
      evento.preventDefault();
      acionarBotaoMenuPrincipal();
    }
    return;
  }

  if (["ArrowUp", "ArrowDown", "Space"].includes(codigo)) {
    evento.preventDefault();
  }

  if (codigo === "ArrowUp") {
    controles.acelerando = true;
    btnAcelerar.classList.add("ativo");
  } else if (codigo === "ArrowDown") {
    controles.freiando = true;
    btnFreio.classList.add("ativo");
  } else if (codigo === "Space") {
    controles.nitro = true;
    btnNitro.classList.add("ativo");
  }

  if (tecla >= "1" && tecla <= "5") {
    trocarMarcha(Number(tecla));
  }
});

window.addEventListener("keyup", (evento) => {
  const codigo = evento.code;

  if (codigo === "ArrowUp") {
    controles.acelerando = false;
    btnAcelerar.classList.remove("ativo");
  } else if (codigo === "ArrowDown") {
    controles.freiando = false;
    btnFreio.classList.remove("ativo");
  } else if (codigo === "Space") {
    controles.nitro = false;
    btnNitro.classList.remove("ativo");
  }
});

function configurarBotaoSegurar(elemento, propriedadeControle) {
  const ativar = (e) => {
    e.preventDefault();
    controles[propriedadeControle] = true;
    elemento.classList.add("ativo");
  };
  const desativar = (e) => {
    e.preventDefault();
    controles[propriedadeControle] = false;
    elemento.classList.remove("ativo");
  };

  elemento.addEventListener("pointerdown", ativar);
  elemento.addEventListener("pointerup", desativar);
  elemento.addEventListener("pointerleave", desativar);
  elemento.addEventListener("pointercancel", desativar);
}

configurarBotaoSegurar(btnAcelerar, "acelerando");
configurarBotaoSegurar(btnFreio, "freiando");
configurarBotaoSegurar(btnNitro, "nitro");

botoesMarcha.forEach((botao) => {
  botao.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    trocarMarcha(Number(botao.dataset.marcha));
  });
});

botaoTema.addEventListener("click", alternarTemaManual);
botaoAcaoPrincipal.addEventListener("click", acionarBotaoMenuPrincipal);
botaoAcaoPrincipal.focus();

// Inicialização ao abrir o arquivo
avisarPortalPronto();
avisarPortalRedimensionamento();
atualizarPainelHTML();
desenharCena();
requestAnimationFrame(cicloPrincipal);