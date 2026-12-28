// Líquido rosa da página de início: a onda ondula, as bolhas sobem do fundo
// e estouram na superfície, e o mouse empurra a água.
// Sem JavaScript, ou com animações desativadas no aparelho, ficam as ondas paradas do Figma.
(() => {
    const liquido = document.querySelector('.liquido');
    if (!liquido) return;

    // Para ajustar o efeito, mexa aqui
    const AJUSTES = {
        altura: 0.05,      // quanto a onda sobe e desce, em relação à altura dela
        velocidade: 1,     // 2 = duas vezes mais rápido
        bolhas: 55,        // 1 bolha a cada 55 px de largura
        maxBolhas: 26,
        folga: 70,         // espaço acima da onda para os respingos
    };

    // Curvas das ondas, copiadas do Figma
    const CURVAS = {
        celular: {
            largura: 390, alturaEntrada: 120, alturaSaida: 60,
            fundo: 'M0 60C60 74 120 60 190 44C260 28 330 24 390 0',
            frente: 'M0 14C50 0 100 24 150 40C210 58 280 40 330 50C360 56 376 54 390 48',
            saida: 'M0 40C30 26 64 32 100 44C150 60 190 52 240 36C290 20 340 6 390 20',
        },
        computador: {
            largura: 1440, alturaEntrada: 240, alturaSaida: 130,
            fundo: 'M0 120C120 150 260 170 420 150C640 122 760 60 960 62C1140 64 1290 20 1440 0',
            frente: 'M0 40C110 10 210 20 330 66C470 120 610 132 780 112C960 90 1120 96 1250 126C1330 144 1390 140 1440 122',
            saida: 'M0 78C40 58 90 39 160 34C300 24 400 78 580 104C760 130 900 104 1040 62C1180 20 1300 20 1440 60',
        },
    };
    const PONTOS = 72; // em quantos pontos cada onda é dividida

    const cor = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
    const ROSA = cor('--rosa'), ROSA_MEDIO = cor('--rosa-medio'), ROSA_CLARO = cor('--rosa-claro');

    const tela = document.createElement('canvas');
    tela.className = 'liquido__tela';
    tela.setAttribute('aria-hidden', 'true');
    const ctx = tela.getContext('2d');
    const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
    const telaMedia = window.matchMedia('(min-width: 768px)');

    let largura, altura, alturaEntrada, alturaSaida, formas, bolhas = [], estouros = [];
    let quadro = 0, ultimo = 0, tempo = 0, visivel = false;

    // Superfície da água como uma fileira de molas: cada ponto puxa os vizinhos
    const agua = new Float32Array(PONTOS + 1);
    const forca = new Float32Array(PONTOS + 1);

    // Lê a altura de uma curva do Figma em pontos igualmente espaçados
    function amostrar(curva, larguraCurva) {
        const caminho = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        caminho.setAttribute('d', curva);
        const total = caminho.getTotalLength(), alturas = [];
        let distancia = 0, antes = caminho.getPointAtLength(0), depois = antes;
        for (let i = 0; i <= PONTOS; i++) {
            const x = (i / PONTOS) * larguraCurva;
            while (depois.x < x && distancia < total) {
                antes = depois;
                distancia += larguraCurva / 400;
                depois = caminho.getPointAtLength(distancia);
            }
            const trecho = depois.x - antes.x;
            alturas.push(trecho ? antes.y + (depois.y - antes.y) * Math.min(1, (x - antes.x) / trecho) : depois.y);
        }
        return alturas;
    }

    function medir() {
        const curva = telaMedia.matches ? CURVAS.computador : CURVAS.celular;
        largura = liquido.clientWidth;
        altura = liquido.clientHeight;
        alturaEntrada = liquido.querySelector('.liquido__entrada').offsetHeight;
        alturaSaida = liquido.querySelector('.liquido__saida').offsetHeight;
        const escala = (alturas, base, alvo) => alturas.map((y) => (y / base) * alvo);
        formas = {
            fundo: escala(amostrar(curva.fundo, curva.largura), curva.alturaEntrada, alturaEntrada),
            frente: escala(amostrar(curva.frente, curva.largura), curva.alturaEntrada, alturaEntrada),
            saida: escala(amostrar(curva.saida, curva.largura), curva.alturaSaida, alturaSaida).map((y) => altura - alturaSaida + y),
        };

        const nitidez = Math.min(window.devicePixelRatio || 1, 2);
        tela.width = Math.round(largura * nitidez);
        tela.height = Math.round((altura + AJUSTES.folga) * nitidez);
        tela.style.top = `${-AJUSTES.folga}px`;
        tela.style.height = `${altura + AJUSTES.folga}px`;
        ctx.setTransform(nitidez, 0, 0, nitidez, 0, AJUSTES.folga * nitidez);

        const quantidade = Math.min(AJUSTES.maxBolhas, Math.max(8, Math.round(largura / AJUSTES.bolhas)));
        bolhas = Array.from({ length: quantidade }, () => novaBolha(true));
    }

    // Movimento da onda: duas ondulações em velocidades diferentes, para nunca parecer repetida
    function balanco(i, fase) {
        const x = (i / PONTOS) * largura, t = tempo * AJUSTES.velocidade;
        const comprimento = Math.max(320, largura * 0.45);
        return alturaEntrada * AJUSTES.altura *
            (Math.sin((x / comprimento) * 6.28 - t * 1.1 + fase) + 0.55 * Math.sin((x / comprimento) * 11 + t * 0.8 + fase * 2));
    }
    const yFrente = (i) => formas.frente[i] + balanco(i, 0) + agua[i];
    const yFundo = (i) => formas.fundo[i] + balanco(i, 2.2) + agua[i] * 0.4;
    const ySaida = (i) => formas.saida[i] + balanco(i, 4) * 0.7;
    const indice = (x) => Math.max(0, Math.min(PONTOS, Math.round((x / largura) * PONTOS)));

    function empurrar(x, impulso, alcance = 2) {
        const centro = indice(x);
        for (let i = -alcance; i <= alcance; i++) {
            if (centro + i >= 0 && centro + i <= PONTOS) forca[centro + i] += impulso * (1 - Math.abs(i) / (alcance + 1));
        }
    }

    function novaBolha(espalhar) {
        const raio = Math.random() < 0.3 ? 9 + Math.random() * 13 : 3 + Math.random() * 5;
        const x = 12 + Math.random() * (largura - 24);
        const fundo = formas.saida[indice(x)] - raio;
        return {
            x, raio,
            y: espalhar ? alturaEntrada + Math.random() * (fundo - alturaEntrada) : fundo,
            idade: espalhar ? 1 : 0,
            subida: 22 + raio * 1.6 + Math.random() * 18,
            fase: Math.random() * 6.28,
            cor: raio > 8 ? ROSA_MEDIO : ROSA_CLARO,
            espera: espalhar ? 0 : Math.random() * 2.5,
        };
    }

    function atualizar(dt) {
        tempo += dt;
        for (let i = 0; i <= PONTOS; i++) {
            const esquerda = agua[Math.max(0, i - 1)], direita = agua[Math.min(PONTOS, i + 1)];
            forca[i] += ((esquerda + direita - 2 * agua[i]) * 190 - agua[i] * 26) * dt;
            forca[i] *= 1 - 1.9 * dt;
        }
        for (let i = 0; i <= PONTOS; i++) agua[i] = Math.max(-45, Math.min(45, agua[i] + forca[i] * dt));

        bolhas = bolhas.map((b) => {
            if (b.espera > 0) { b.espera -= dt; return b; }
            b.idade = Math.min(1, b.idade + dt * 1.6);
            b.y -= b.subida * dt;
            const x = b.x + Math.sin(tempo * 1.3 + b.fase) * 6;
            if (b.y - b.raio > yFrente(indice(x))) return b;
            // chegou na superfície: estoura e balança a água
            estouros.push({ x, y: b.y - b.raio, raio: b.raio, vida: 1 });
            empurrar(x, -b.raio * 5, 1);
            return novaBolha(false);
        });
        estouros = estouros.filter((e) => (e.vida -= dt * 2.4) > 0);
    }

    function tracarOnda(y) {
        const passo = largura / PONTOS;
        ctx.lineTo(0, y(0));
        for (let i = 1; i < PONTOS; i++) {
            ctx.quadraticCurveTo(i * passo, y(i), (i + 0.5) * passo, (y(i) + y(i + 1)) / 2);
        }
        ctx.lineTo(largura, y(PONTOS));
    }

    function circulo(x, y, raio) { ctx.beginPath(); ctx.arc(x, y, raio, 0, 6.2832); }

    function desenhar() {
        ctx.clearRect(0, -AJUSTES.folga, largura, altura + AJUSTES.folga);

        ctx.fillStyle = ROSA_CLARO;
        ctx.beginPath(); ctx.moveTo(0, alturaEntrada + 40); tracarOnda(yFundo); ctx.lineTo(largura, alturaEntrada + 40); ctx.fill();

        ctx.fillStyle = ROSA;
        ctx.beginPath(); ctx.moveTo(0, ySaida(0)); tracarOnda(yFrente);
        for (let i = PONTOS; i >= 0; i--) ctx.lineTo((i / PONTOS) * largura, ySaida(i));
        ctx.fill();

        for (const b of bolhas) {
            if (b.espera > 0) continue;
            ctx.fillStyle = b.cor;
            circulo(b.x + Math.sin(tempo * 1.3 + b.fase) * 6, b.y, b.raio * b.idade);
            ctx.fill();
        }

        ctx.strokeStyle = ROSA_MEDIO;
        for (const e of estouros) {
            ctx.globalAlpha = e.vida;
            ctx.lineWidth = 2.5 * e.vida;
            circulo(e.x, e.y, e.raio * (1.9 - e.vida * 0.9));
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    function animar(agora) {
        const passou = Math.min(0.05, (agora - ultimo) / 1000 || 0);
        ultimo = agora;
        // passos pequenos deixam as molas estáveis em telas lentas
        for (let resta = passou; resta > 0; resta -= 1 / 120) atualizar(Math.min(resta, 1 / 120));
        desenhar();
        quadro = requestAnimationFrame(animar);
    }

    // Só anima quando a parte rosa está na tela
    function ligarOuPausar() {
        const deveRodar = visivel && !menosMovimento.matches;
        if (deveRodar && !quadro) { ultimo = performance.now(); quadro = requestAnimationFrame(animar); }
        if (!deveRodar && quadro) { cancelAnimationFrame(quadro); quadro = 0; }
        liquido.classList.toggle('liquido--vivo', !menosMovimento.matches);
        tela.hidden = menosMovimento.matches;
    }

    // O mouse, ou o toque, empurra a água quando passa perto da superfície
    let anterior = null;
    window.addEventListener('pointermove', (evento) => {
        if (!quadro) return;
        const area = liquido.getBoundingClientRect();
        const x = evento.clientX - area.left, y = evento.clientY - area.top;
        if (anterior && x >= 0 && x <= largura) {
            const distancia = Math.abs(y - yFrente(indice(x)));
            if (distancia < 60) {
                const rapidez = Math.max(-40, Math.min(40, (y - anterior.y) * 2 + Math.abs(x - anterior.x) * 0.6));
                empurrar(x, rapidez * 2.2 * (1 - distancia / 60), 3);
            }
        }
        anterior = { x, y };
    }, { passive: true });

    liquido.insertBefore(tela, liquido.querySelector('.quem-somos'));
    medir();
    desenhar();
    new ResizeObserver(() => {
        if (liquido.clientWidth !== largura || liquido.clientHeight !== altura) { medir(); desenhar(); }
    }).observe(liquido);
    new IntersectionObserver(([entrada]) => { visivel = entrada.isIntersecting; ligarOuPausar(); }, { rootMargin: '80px' }).observe(liquido);
    menosMovimento.addEventListener('change', ligarOuPausar);
    ligarOuPausar();
})();
