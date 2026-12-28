// Abre e fecha o menu no celular
const botao = document.querySelector('.cabecalho__botao');
const menu = document.querySelector('.menu');
const resto = document.querySelectorAll('main, .rodape');
const telaGrande = window.matchMedia('(min-width: 900px)');

function alternarMenu(abrir) {
    document.documentElement.classList.toggle('menu-aberto', abrir);
    botao.setAttribute('aria-expanded', abrir);
    botao.querySelector('.so-leitor').textContent = abrir ? 'Fechar menu' : 'Menu';
    // com o menu aberto, o teclado e o leitor de tela não passam pelo resto da página
    resto.forEach((parte) => { parte.inert = abrir; });
}

const estaAberto = () => botao.getAttribute('aria-expanded') === 'true';

botao.addEventListener('click', () => alternarMenu(!estaAberto()));

menu.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) alternarMenu(false);
});

document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && estaAberto()) {
        alternarMenu(false);
        botao.focus();
    }
});

telaGrande.addEventListener('change', () => alternarMenu(false));
