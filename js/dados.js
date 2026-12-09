/**
 * Letrada — listas de palavras embutidas.
 *
 * O banco completo do Clássico fica em palavras.json e a lista completa de
 * Pokémon em pokemon.json (ver loadExternalData em jogo.js). As listas abaixo
 * garantem que o jogo funcione mesmo sem esses arquivos.
 *
 * Depende de: util.js
 */

/* ---------- Clássico: respostas embutidas (forma-base) ---------- */
const CLASSIC_RAW = `casa gato bola mesa livro porta janela cadeira amigo amiga tempo mundo terra fogo água vento chuva nuvem estrela planeta campo praia areia ponte cidade escola igreja trabalho dinheiro sonho noite tarde manhã verão inverno outono festa música dança canto poema letra papel caneta lápis caderno quadro carta jornal revista cinema teatro museu jardim flor rosa árvore folha fruta banana laranja limão pera maçã melão carne peixe frango arroz feijão queijo leite café açúcar bolo doce salada sopa prato garfo faca colher copo xícara panela fogão cozinha quarto banho sala varanda telhado parede chão escada piso tapete cortina espelho relógio cama sofá armário gaveta chave cofre caixa sacola mochila roupa camisa calça saia vestido sapato meia chapéu bolsa anel colar brinco óculos cabelo olho boca nariz orelha dente língua braço perna dedo joelho ombro peito costas corpo coração sangue saúde doença médico remédio hospital carro ônibus trem avião barco navio moto estrada viagem mapa hotel cachorro coelho cavalo vaca porco ovelha galinha pato peru leão tigre urso lobo raposa macaco girafa zebra cobra sapo baleia golfinho tubarão abelha formiga aranha pássaro coruja águia pombo papagaio tucano onça jacaré tatu capivara amor ódio medo raiva alegria tristeza saudade guerra vida morte sorte azar verdade mentira ideia razão força poder honra glória fama calma pressa silêncio barulho grito risada sorriso abraço beijo carinho segredo mistério enigma desafio jogo partida vitória derrota prêmio ouro prata ferro pedra metal vidro madeira tinta branco preto verde azul amarelo vermelho roxo cinza marrom claro escuro forte fraco grande pequeno alto baixo longo curto rápido lento novo velho jovem bonito feio feliz triste calmo bravo gentil amargo salgado quente frio morno úmido seco limpo sujo cheio vazio rico pobre fácil difícil simples certo errado livre junto sozinho perto longe dentro fora acima abaixo sempre nunca agora depois antes hoje ontem amanhã cedo andar correr pular nadar voar falar ouvir olhar comer beber dormir sonhar pensar sentir viver morar estudar escrever cantar dançar jogar brincar ganhar perder buscar achar chegar partir voltar abrir fechar subir descer entrar sair ficar mudar crescer nascer morrer lutar vencer ajudar cuidar chorar sorrir gritar calar amar odiar lembrar esquecer aprender ensinar começar acabar limpar lavar cozinhar comprar vender pagar contar somar medir pesar cortar pintar desenhar plantar pescar caçar tocar chamar esperar viajar dirigir hora minuto segundo semana século época data agenda número conta nota preço valor custo lucro banco loja mercado feira padaria farmácia bairro vila aldeia reino país nação povo gente pessoa homem mulher criança menino menina filho filha irmão irmã primo prima esposa marido vizinho colega chefe patrão aluno aluna professor mestre doutor juiz rei rainha príncipe princesa herói vilão fada bruxa dragão monstro fantasma anjo demônio inferno lago ilha morro monte serra vale floresta selva deserto neve gelo raio trovão arco flecha espada escudo castelo torre muralha palácio templo ruína tesouro moeda joia cristal diamante pérola concha onda maré porto farol âncora vela remo rede anzol isca`;

/* Substantivos e adjetivos extras, usados como respostas e para gerar flexões. */
const EXTRA_NOUNS = `abismo abrigo acesso acordo adulto afeto agulha alcance alma altar alvo amante ambiente amostra animal antigo anúncio apoio arame arena argila arma arte artigo asa assunto astro atalho ator atriz aula autor aval avenida aviso azeite bagagem bainha balança balde balcão bambu banda bandeira banheiro barba barro base batalha batata bebida beco beleza berço bicho bigode bilhete bispo bloco boato bode boi boné borda bosque bota botão brilho brisa broto bruma busca cabana cabo cabra cacho cadeia calor câmera caminho canal canção caneca canela canoa cantor capa capela capim capital cara caráter cargo carga carreira carroça casaco casca casco cauda caule cédula cela cena cenário centro cerca certeza cerveja cesta chama chapa cheiro cinto círculo civil classe clima clube cobre código coisa cola colina coluna comando começo comida cômodo conde conto copa cópia coral corda coroa corrida corte costa costume couro crença crise cruz cuidado culpa cume cunhado curso curva dado dama defesa delta desejo destino detalhe dever diabo diário dica dieta disco dívida dono dose drama dúvida eco edifício efeito eixo elefante enredo entrada envelope equipe erro escala escova espaço espécie espinho esporte esquina estado estátua estilo estudo exame exemplo exílio fábrica face falta família farinha fase fava favor fazenda febre feitiço feixe feno ferida fibra ficha figura filme fio firma fita foco fome fonte forma forno fortuna fração frase frente fruto fumaça fundo funil furo futuro gado gaiola galho ganso garoto garota garra garrafa gasto gema gênio gesto gigante giz golpe gosto gota graça grade grama grão gravata grilo grupo guarda guia hábito harpa hino história horta hóspede humor idade ídolo imagem império inseto inveja jarra jaula jeito julho junho justiça lama lâmpada lança lareira lata lavoura lebre legume lei lema lenço lenda lençol leque licor lima limite linha linho lírio lixo local lombo lousa louça lugar luta luva luxo mágica magia maio malha manto máquina marca março margem massa mastro mato medalha medida meio melodia membro memória menta mente mérito meta metro milho mina missão mistura moda moinho moita moldura momento monge moral morcego motivo motor móvel muro nabo natal neblina negócio nervo ninho nível noiva noivo nome norte notícia novela objeto obra oceano oferta oficina olhar opção órgão orgulho origem osso ostra ouvido padre palavra palco palha palmo pano papo parque parte passo pasta pata pátio pausa pavão pedaço pedido pele pena pente pepino pergunta perfume perigo período pernil pescoço peso piada piano pilha pincel pinheiro pintura pirata pista planta plano pluma pneu poço poeira poeta polícia polvo ponto porão posse praça prazer prédio presente prisão prova pulmão pulso queixo questão quintal rabo raça raiz ramo rapaz recado regra relógio renda resto retrato riacho risco ritmo robô roda rolha romance rosto rumo sabão sabor saco safra sala salto samba santo selo semente senhor senha sentido serviço sinal sino sítio sobra sócio sogra soldado solo sombra sorvete suco sujeito suor susto tabela talento tambor tampa tarefa taxa teia tecido tela telha tema tenda terno terreno tesoura teto texto tijolo título toalha tomate tombo topo touro traço trapo trato trevo tribo trigo trilha trono tronco tropa truque tubo túnel turma turno unha usina vagão vapor vara vaso veia veludo venda veneno verbo verso vinho viola visita vista viúva voto vulcão xadrez zona termo senso falha linha lado modo caso fato coisa causa tipo ordem folga mudança lembrança amizade cidade bondade vontade saudade felicidade paciência ciência escolha resposta história conversa notícia problema sistema planeta programa idioma clima tema
aberto agudo alegre amável amplo árduo atento atual azedo bacana barato breve brusco cansado capaz caro cego chato comum contente correto cruel culto curioso digno direito discreto distante doente dourado duro elegante enorme esperto estranho exato famoso fechado feroz fiel fino firme frágil franco fresco geral gordo grato grave grosso honesto humano ideal igual imenso inteiro inútil justo largo leal legal leve lindo liso lógico louco magro maior maduro menor mole morto mudo nervoso nobre normal nulo óbvio oculto ótimo pálido pesado pleno pronto próximo puro quieto raro real rígido rude sábio sadio sério sincero sóbrio sólido suave tenso tímido total último único útil vago valente vasto vivo vulgar ocupado preparado querido amado`;

/* Palavras funcionais e numerais: aceitas como palpite, nunca sorteadas. */
const EXTRA_WORDS = `acima ainda algo alguém além apenas aqui assim através bastante cada contra daqui desde dessa desse durante embora enquanto então entre essa esse esta este isso isto juntos logo mais menos mesmo muito nada nenhum nenhuma ninguém nossa nosso outra outro pela pelo pois porém porque pouco quais qual quando quanto quase sobre talvez também tanto todo toda tudo vários várias dois três quatro cinco seis sete oito nove onze doze treze quinze vinte trinta cento milhão primeiro terceiro quarto quinto sexto sétimo oitavo nono décimo`;

/* Infinitivos cujas conjugações regulares são aceitas como palpite. */
const VERBS_RAW = `abraçar acabar aceitar achar acordar adorar afastar agarrar agitar ajudar alcançar alegrar almoçar alugar amar andar anotar apagar apanhar apertar apoiar apontar apostar aprender aprovar arrumar assinar assustar atacar atirar atuar avisar baixar beijar bater beber brigar brilhar brincar buscar calar cansar cantar casar causar cavar chamar chegar chorar chover chutar cobrar colar começar comer comprar contar copiar correr cortar costurar crescer criar cruzar cuidar curar dançar deitar deixar demorar desejar descer desenhar dirigir dobrar dormir durar embarcar empurrar encontrar ensinar entrar enviar errar escolher escrever escutar esperar espalhar esquecer estudar evitar explicar falar faltar fechar ficar fingir firmar formar fugir fumar furar ganhar gastar girar gostar gritar guardar guiar iludir imaginar jantar jogar juntar jurar lançar largar lavar lembrar levar ligar limpar lutar mandar marcar matar medir mentir mexer mirar molhar montar morar morrer mostrar mudar nadar nascer negar notar odiar olhar ouvir pagar parar partir passar pegar pensar perder pesar pescar pintar pisar plantar pular puxar quebrar queimar reclamar remar repetir resolver respirar rezar roubar saltar salvar secar seguir sentar sentir separar servir sofrer somar soprar sorrir subir sujar surgir tentar terminar tirar tocar tomar trabalhar tratar travar trocar usar valer varrer vencer vender viajar virar visitar viver voar voltar votar abrir assistir decidir discutir dividir existir insistir partir permitir proibir sumir unir correr crer ler ver dar estar fazer dizer poder querer saber trazer pedir sair cair haver chegar`;

/* Formas de verbos irregulares que as regras de conjugação não geram. */
const IRREGULAR_FORMS = `sou somos era eras éramos eram fui foste foi fomos foram seja sejam sejamos seria seriam serei será seremos serão fosse fossem sendo sido estou estás está estamos estão estava estavam estive esteve estivemos estiveram esteja estejam estaria estarei estando estivesse tenho tens tem temos têm tinha tinham tive teve tivemos tiveram tenha tenham teria terei terá teremos terão tivesse tendo tido vou vais vai vamos vão iam irei irá iremos irão iria indo faço faz fazes fazemos fazem fazia faziam fiz fez fizemos fizeram faça façam faria farei fará faremos farão fizesse fazendo feito feita feitos feitas digo diz dizemos dizem dizia diziam disse disseram dissemos diga digam diria direi dirá dizendo dito dita posso pode podes podemos podem podia podiam pude pôde pudemos puderam possa possam poderia poderá pudesse podendo quero quer queremos querem queria queriam quis quisemos quiseram queira queiram quisesse sei sabe sabemos sabem sabia sabiam soube soubemos souberam saiba saibam saberia saberá soubesse vejo vemos veem viam viu vimos viram veja vejam veria verei verá visse vendo visto vistos venho vem vêm vinha vinham veio viemos vieram venha venham viria virei virá viesse vindo dou dás damos dão dava davam dei deu demos deram deem daria darei dará desse dando trago traz trazemos trazem trazia trouxe trouxeram traga tragam traria trarei trará trouxesse ponho põe pomos põem punha pôs pusemos puseram ponha ponham poria porei pondo posto posta havemos havia houve haja haveria houvesse havendo leio lemos leem liam leu leram leia leiam lendo lido peço pede pedimos pedem peça peçam ouço ouve ouvimos ouvem ouça ouçam durmo durma durmam saio saímos saem saía saíam saiu saíram saia saiam saindo saído caio caímos caem caía caiu caíram caia caiam caindo caído creio cremos creem creu perco perca percam valho valha meço meça sigo siga sigam sinto sinta sintam minto minta sirvo sirva fujo foge fogem fuja sobe sobem`;

/* Palavras curtas (3 letras) cujas flexões têm 4 letras ou mais: mês → meses. */
const SHORT_WORDS = 'luz mês mar sol lua pão mão cão rio céu pai mãe avô avó voz paz cor dor pé fé chá rei lei boi bar gás véu nó dia ano ovo uva sal fim som tom gol dom mel nau';

/* ---------- Temas ---------- */

/* Pokémon da 1ª geração no formato "Nome=Tipo/Tipo", em ordem da Pokédex. */
const POKEMON_RAW = `Bulbasaur=Planta/Veneno;Ivysaur=Planta/Veneno;Venusaur=Planta/Veneno;Charmander=Fogo;Charmeleon=Fogo;Charizard=Fogo/Voador;Squirtle=Água;Wartortle=Água;Blastoise=Água;Caterpie=Inseto;Metapod=Inseto;Butterfree=Inseto/Voador;Weedle=Inseto/Veneno;Kakuna=Inseto/Veneno;Beedrill=Inseto/Veneno;Pidgey=Normal/Voador;Pidgeotto=Normal/Voador;Pidgeot=Normal/Voador;Rattata=Normal;Raticate=Normal;Spearow=Normal/Voador;Fearow=Normal/Voador;Ekans=Veneno;Arbok=Veneno;Pikachu=Elétrico;Raichu=Elétrico;Sandshrew=Terra;Sandslash=Terra;Nidoran♀=Veneno;Nidorina=Veneno;Nidoqueen=Veneno/Terra;Nidoran♂=Veneno;Nidorino=Veneno;Nidoking=Veneno/Terra;Clefairy=Fada;Clefable=Fada;Vulpix=Fogo;Ninetales=Fogo;Jigglypuff=Normal/Fada;Wigglytuff=Normal/Fada;Zubat=Veneno/Voador;Golbat=Veneno/Voador;Oddish=Planta/Veneno;Gloom=Planta/Veneno;Vileplume=Planta/Veneno;Paras=Inseto/Planta;Parasect=Inseto/Planta;Venonat=Inseto/Veneno;Venomoth=Inseto/Veneno;Diglett=Terra;Dugtrio=Terra;Meowth=Normal;Persian=Normal;Psyduck=Água;Golduck=Água;Mankey=Lutador;Primeape=Lutador;Growlithe=Fogo;Arcanine=Fogo;Poliwag=Água;Poliwhirl=Água;Poliwrath=Água/Lutador;Abra=Psíquico;Kadabra=Psíquico;Alakazam=Psíquico;Machop=Lutador;Machoke=Lutador;Machamp=Lutador;Bellsprout=Planta/Veneno;Weepinbell=Planta/Veneno;Victreebel=Planta/Veneno;Tentacool=Água/Veneno;Tentacruel=Água/Veneno;Geodude=Pedra/Terra;Graveler=Pedra/Terra;Golem=Pedra/Terra;Ponyta=Fogo;Rapidash=Fogo;Slowpoke=Água/Psíquico;Slowbro=Água/Psíquico;Magnemite=Elétrico/Aço;Magneton=Elétrico/Aço;Farfetch'd=Normal/Voador;Doduo=Normal/Voador;Dodrio=Normal/Voador;Seel=Água;Dewgong=Água/Gelo;Grimer=Veneno;Muk=Veneno;Shellder=Água;Cloyster=Água/Gelo;Gastly=Fantasma/Veneno;Haunter=Fantasma/Veneno;Gengar=Fantasma/Veneno;Onix=Pedra/Terra;Drowzee=Psíquico;Hypno=Psíquico;Krabby=Água;Kingler=Água;Voltorb=Elétrico;Electrode=Elétrico;Exeggcute=Planta/Psíquico;Exeggutor=Planta/Psíquico;Cubone=Terra;Marowak=Terra;Hitmonlee=Lutador;Hitmonchan=Lutador;Lickitung=Normal;Koffing=Veneno;Weezing=Veneno;Rhyhorn=Terra/Pedra;Rhydon=Terra/Pedra;Chansey=Normal;Tangela=Planta;Kangaskhan=Normal;Horsea=Água;Seadra=Água;Goldeen=Água;Seaking=Água;Staryu=Água;Starmie=Água/Psíquico;Mr. Mime=Psíquico/Fada;Scyther=Inseto/Voador;Jynx=Gelo/Psíquico;Electabuzz=Elétrico;Magmar=Fogo;Pinsir=Inseto;Tauros=Normal;Magikarp=Água;Gyarados=Água/Voador;Lapras=Água/Gelo;Ditto=Normal;Eevee=Normal;Vaporeon=Água;Jolteon=Elétrico;Flareon=Fogo;Porygon=Normal;Omanyte=Pedra/Água;Omastar=Pedra/Água;Kabuto=Pedra/Água;Kabutops=Pedra/Água;Aerodactyl=Pedra/Voador;Snorlax=Normal;Articuno=Gelo/Voador;Zapdos=Elétrico/Voador;Moltres=Fogo/Voador;Dratini=Dragão;Dragonair=Dragão;Dragonite=Dragão/Voador;Mewtwo=Psíquico;Mew=Psíquico`;

/* Comidas agrupadas pela categoria usada como dica. */
const FOOD_RAW = {
 'Fruta':`banana laranja limão pera maçã melão melancia manga mamão abacaxi morango amora cereja pêssego ameixa kiwi goiaba caju acerola jaca coco açaí cupuaçu pitanga graviola maracujá figo tâmara carambola caqui lichia mexerica tangerina abacate`,
 'Prato':`feijoada lasanha pizza risoto moqueca vatapá acarajé tapioca cuscuz farofa pamonha canjica coxinha pastel empada esfiha quibe torta omelete sopa salada panqueca macarrão nhoque polenta churrasco sushi taco burrito paella galinhada baião tropeiro tutu sanduíche`,
 'Doce':`pudim quindim cocada paçoca bolo sorvete mousse pavê biscoito bombom chocolate rapadura goiabada cajuzinho suspiro bala pirulito churros beijinho geleia`,
 'Bebida':`café suco leite água cerveja vinho guaraná cachaça chimarrão tererê mate limonada vitamina iogurte`,
 'Ingrediente':`arroz feijão queijo presunto manteiga farinha açúcar azeite alho cebola tomate batata cenoura alface couve repolho pepino abóbora milho ervilha lentilha quiabo chuchu berinjela pimenta pimentão salsa orégano canela cravo carne frango peixe camarão linguiça bacon salame mandioca inhame bolacha granola aveia amendoim castanha nozes`
};

/* Lugares: cada linha é "dica: lugar, lugar, …". Nomes com espaço viram uma palavra só (São Paulo → SAOPAULO). */
const PLACES_RAW = `País da Europa: Albânia, Alemanha, Andorra, Áustria, Bélgica, Bulgária, Chipre, Croácia, Escócia, Eslováquia, Eslovênia, Espanha, Estônia, França, Grécia, Holanda, Hungria, Irlanda, Islândia, Itália, Kosovo, Letônia, Lituânia, Malta, Moldávia, Mônaco, Noruega, Polônia, Portugal, Romênia, Rússia, Sérvia, Suécia, Suíça, Ucrânia, Vaticano, Gales, Belarus
País da Ásia: Armênia, Barein, Brunei, Butão, Camboja, Catar, China, Coreia, Geórgia, Índia, Irã, Iraque, Israel, Japão, Jordânia, Kuwait, Laos, Líbano, Malásia, Maldivas, Mongólia, Myanmar, Nepal, Omã, Síria, Taiwan, Turquia, Vietnã, Iêmen, Timor
País da África: Angola, Argélia, Benin, Botsuana, Camarões, Chade, Comores, Congo, Egito, Eritreia, Etiópia, Gabão, Gâmbia, Gana, Guiné, Lesoto, Libéria, Líbia, Malawi, Mali, Marrocos, Namíbia, Níger, Nigéria, Quênia, Ruanda, Senegal, Somália, Sudão, Tanzânia, Togo, Tunísia, Uganda, Zâmbia, Zimbábue, Moçambique, Djibuti
País das Américas: Bahamas, Belize, Bolívia, Brasil, Canadá, Chile, Colômbia, Cuba, Equador, Granada, Guiana, Haiti, Honduras, Jamaica, México, Panamá, Paraguai, Peru, Suriname, Uruguai, Dominica, Barbados, Venezuela
País da Oceania: Fiji, Nauru, Palau, Samoa, Tonga, Tuvalu, Vanuatu, Kiribati
Continente: África, Europa, Ásia, Oceania, América
Estado do Norte: Acre, Amapá, Amazonas, Pará, Rondônia, Roraima, Tocantins
Estado do Nordeste: Alagoas, Bahia, Ceará, Maranhão, Paraíba, Piauí, Sergipe
Estado do Centro-Oeste: Goiás
Estado do Sudeste: São Paulo
Estado do Sul: Paraná
Capital do Nordeste: Maceió, Salvador, São Luís, Recife, Teresina, Natal, Aracaju
Capital do Norte: Macapá, Manaus, Belém, Palmas, Boa Vista
Capital do Centro-Oeste: Brasília, Goiânia, Cuiabá
Capital do Sudeste: Vitória
Capital do Sul: Curitiba
Cidade do Brasil: Santos, Campinas, Niterói, Paraty, Gramado, Olinda, Ilhéus, Búzios, Bonito, Londrina, Maringá, Blumenau, Sorocaba, Ubatuba, Juazeiro, Caruaru, Mossoró, Uberaba, Pelotas, Santarém, Itabuna, Osasco, Guarujá, Canela, Jundiaí, Contagem, Betim, Anápolis, Chapecó, Cascavel, Petrolina, Parintins, Marabá, Imperatriz, Ipatinga, Bauru, Franca, Limeira, Piracicaba, Taubaté, Macaé, Cabo Frio, Angra, Itajaí, Lages, Toledo, Gravataí, Canoas, Arapiraca, Sobral, Crato, Caxias
Região do Brasil: Amazônia, Pantanal, Sertão, Cerrado, Caatinga, Pampa
Capital da Europa: Paris, Londres, Roma, Madri, Lisboa, Berlim, Viena, Atenas, Moscou, Dublin, Oslo, Praga, Varsóvia, Bruxelas, Amsterdã, Berna, Kiev, Sófia, Zagreb, Riga, Tallinn, Vilnius, Minsk, Belgrado, Helsinque, Estocolmo, Bucareste
Capital da Ásia: Tóquio, Pequim, Seul, Bagdá, Teerã, Jacarta, Manila, Hanói, Doha, Cabul, Amã, Beirute, Damasco, Riad, Ancara, Bangcoc, Taipé, Dili
Capital da África: Cairo, Dacar, Luanda, Maputo, Argel, Rabat, Túnis, Trípoli, Nairóbi, Abuja, Acra, Pretória, Cartum, Harare, Kigali, Bissau
Capital das Américas: Ottawa, Havana, Lima, Bogotá, Caracas, Quito, Santiago, Assunção, Kingston, Manágua
Capital da Oceania: Camberra
Cidade do mundo: Nova York, Chicago, Miami, Boston, Dallas, Houston, Seattle, Denver, Toronto, Sydney, Dubai, Milão, Veneza, Nápoles, Florença, Porto, Coimbra, Sevilha, Munique, Hamburgo, Marselha, Lyon, Xangai, Osaka, Quioto, Istambul, Mumbai, Cancún, Rosário, Córdoba, Valência, Bilbau, Genebra, Zurique, Hollywood, Orlando, Detroit, Atlanta, Montreal, Vancouver, Melbourne, Auckland, Kyoto, Macau, Hong Kong, Mendoza, Cusco, Medellín, Cartagena, Málaga, Granada, Toledo, Verona, Pisa, Siena, Bolonha, Turim, Belfast, Glasgow, Dresden, Colônia, Nice, Cannes, Bordéus, Tânger, Meca, Jerusalém, Petra
Região do mundo: Saara, Sibéria, Alasca, Havaí, Caribe, Patagônia, Bálcãs, Ártico, Tibete, Sahel, Toscana, Andaluzia, Baviera, Escandinávia, Mesopotâmia`;

/* ---------- Listas prontas para o jogo ---------- */

const splitWords = text => text.trim().split(/\s+/);

const POKEMON = uniquePlayable(POKEMON_RAW.split(';').map((entry, index) => {
  const [name, types] = entry.split('=');
  return { w: name, n: normalizeWord(name), ctx: `Pokédex nº ${index + 1} · 1ª geração · Tipo ${types.replace('/', ' e ')}` };
}));

const FOOD = uniquePlayable(Object.entries(FOOD_RAW).flatMap(([category, list]) =>
  splitWords(list).map(w => ({ w, n: normalizeWord(w), ctx: `Categoria: ${category}` }))));

const PLACES = uniquePlayable(PLACES_RAW.trim().split('\n').flatMap(line => {
  const [hint, list] = line.split(':');
  return list.split(',').map(s => s.trim()).filter(Boolean).map(w => ({ w, n: normalizeWord(w), ctx: hint.trim() }));
}));

const CLASSIC_FALLBACK = uniquePlayable(
  splitWords(CLASSIC_RAW).concat(splitWords(EXTRA_NOUNS)).map(w => ({ w, n: normalizeWord(w) })));

/* ---------- Palpites aceitos sem o palavras.json ----------
   Gera plurais, femininos, diminutivos e conjugações regulares a partir das
   listas acima. Pode aceitar uma ou outra forma inexistente, o que incomoda
   menos do que recusar uma palavra válida. */

/** Flexões nominais de uma palavra normalizada (plural, feminino, diminutivo). */
function inflections(word) {
  const out = [word], last = word.slice(-1), last2 = word.slice(-2), stem = word.slice(0, -1);
  if ('AEIOU'.includes(last)) out.push(word + 'S');
  if (last2 === 'AO') { const b = word.slice(0, -2); out.push(b + 'OES', b + 'AES', b + 'AOS', b + 'A', b + 'AS', b + 'ONA', b + 'ONAS'); }
  if ('RZSN'.includes(last)) out.push(word + 'ES');
  if (last === 'L') last2 === 'IL' ? out.push(stem + 'S', word.slice(0, -2) + 'EIS') : out.push(stem + 'IS');
  if (last === 'M') out.push(stem + 'NS');
  if (last === 'O') out.push(stem + 'A', stem + 'AS');
  if (last === 'A') out.push(stem + 'O', stem + 'OS');
  if (last2 === 'OR') out.push(word + 'A', word + 'AS');
  if ('AO'.includes(last)) ['INHO', 'INHA', 'INHOS', 'INHAS'].forEach(x => out.push(stem + x));
  else out.push(word + 'ZINHO', word + 'ZINHA');
  return out;
}

const VERB_ENDINGS = {
  A: 'O AS A AMOS AIS AM EI ASTE OU ASTES ARAM AVA AVAS AVAMOS AVEIS AVAM E ES EMOS EIS EM ASSE ASSES ASSEMOS ASSEM ARA ARAS ARAMOS ADO ADA ADOS ADAS ANDO',
  E: 'O ES E EMOS EIS EM I ESTE EU ESTES ERAM IA IAS IAMOS IEIS IAM A AS AMOS AIS AM ESSE ESSES ESSEMOS ESSEM ERA ERAS ERAMOS IDO IDA IDOS IDAS ENDO',
  I: 'O ES E IMOS IS EM I ISTE IU ISTES IRAM IA IAS IAMOS IEIS IAM A AS AMOS AIS AM ISSE ISSES ISSEMOS ISSEM IRA IRAS IRAMOS IDO IDA IDOS IDAS INDO',
};
/* Futuro, condicional e infinitivo pessoal: somados ao próprio infinitivo. */
const INFINITIVE_ENDINGS = ['', 'EI', 'AS', 'A', 'EMOS', 'EIS', 'AO', 'IA', 'IAS', 'IAMOS', 'IEIS', 'IAM', 'ES', 'MOS', 'DES', 'EM'];

/** Conjugações regulares de um infinitivo normalizado (FALAR → FALO, FALOU, …). */
function conjugations(infinitive) {
  const ending = infinitive.slice(-2), stem = infinitive.slice(0, -2), vowel = ending[0], out = [];
  if (!['AR', 'ER', 'IR'].includes(ending) || !stem) return out;
  // ajustes de grafia: fique, chegue, dirijo, sigo
  const stemsFor = next => {
    if (vowel === 'A' && next === 'E') {
      if (stem.endsWith('C')) return [stem.slice(0, -1) + 'QU'];
      if (stem.endsWith('G')) return [stem + 'U'];
    }
    if (vowel !== 'A' && 'OA'.includes(next)) {
      if (stem.endsWith('GU')) return [stem.slice(0, -1)];
      if (stem.endsWith('G')) return [stem.slice(0, -1) + 'J', stem];
    }
    return [stem];
  };
  VERB_ENDINGS[vowel].split(' ').forEach(end => stemsFor(end[0]).forEach(s => out.push(s + end)));
  INFINITIVE_ENDINGS.forEach(end => out.push(infinitive + end));
  return out;
}

const FALLBACK_ACCEPTED = (() => {
  const set = new Set();
  const add = w => { if (w.length >= MIN_LETTERS && w.length <= MAX_LETTERS) set.add(w); };
  const verbs = new Set(splitWords(VERBS_RAW).map(normalizeWord));
  splitWords(CLASSIC_RAW).map(normalizeWord).forEach(w => {
    inflections(w).forEach(add);
    if (/(AR|ER|IR)$/.test(w)) verbs.add(w);
  });
  splitWords(EXTRA_NOUNS).map(normalizeWord).forEach(w => inflections(w).forEach(add));
  splitWords(SHORT_WORDS).map(normalizeWord).forEach(w => inflections(w).forEach(add));
  splitWords(EXTRA_WORDS).map(normalizeWord).forEach(add);
  splitWords(IRREGULAR_FORMS).map(normalizeWord).forEach(add);
  verbs.forEach(v => { add(v); conjugations(v).forEach(add); });
  return set;
})();
