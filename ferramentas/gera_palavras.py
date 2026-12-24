# Gera palavras.json para o Letrada a partir de:
#  - palavras.txt (pythonprobr/palavras, dicionário do LibreOffice, MPL-2.0)
#    https://github.com/pythonprobr/palavras
#  - pt_br_50k.txt (hermitdave/FrequencyWords, legendas do OpenSubtitles, CC BY-SA 4.0)
#    https://github.com/hermitdave/FrequencyWords/tree/master/content/2018/pt_br
#
# Uso:  python3 gera_palavras.py palavras.txt pt_br_50k.txt [stopwords.txt]
#   stopwords.txt (opcional): lista de palavras funcionais, uma por linha
#   (foi usada a lista em português do PostgreSQL, portuguese.stop).
#
# O que o script muda nas listas originais (exigido pelas licenças): tira acentos
# e passa para maiúsculas, fica só com palavras de 4 a 8 letras, acrescenta
# conjugações regulares de verbos frequentes e, para as respostas, corta palavras
# raras, funcionais, impróprias e verbos conjugados.
import unicodedata,re,collections,json,csv,sys,os
def norm(s): return ''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn').upper()
if len(sys.argv)<3: sys.exit('Uso: python3 gera_palavras.py palavras.txt pt_br_50k.txt [stopwords.txt]')
DIC=sys.argv[1]; FRQ=sys.argv[2]; STOP=sys.argv[3] if len(sys.argv)>3 else None
words=[l.strip() for l in open(DIC,encoding='utf-8') if l.strip()]
low=[w for w in words if re.fullmatch(r"[a-zà-ÿ]+",w)]
lowset=set(low)
freq=[]
for l in open(FRQ,encoding='utf-8'):
    w,c=l.rsplit(' ',1);freq.append((w,int(c)))
fmap=dict(freq)
ok=lambda n:4<=len(n)<=8 and re.fullmatch('[A-Z]+',n)

# ---------- palpites aceitos ----------
aceitas=set(norm(w) for w in low if ok(norm(w)))
# conjugações regulares dos verbos que aparecem na lista de frequência (o dicionário quase não traz conjugações)
S={'A':'O AS A AMOS AIS AM EI ASTE OU ASTES ARAM AVA AVAS AVAMOS AVEIS AVAM E ES EMOS EIS EM ASSE ASSES ASSEMOS ASSEM ARA ARAS ARAMOS ADO ADA ADOS ADAS ANDO',
   'E':'O ES E EMOS EIS EM I ESTE EU ESTES ERAM IA IAS IAMOS IEIS IAM A AS AMOS AIS AM ESSE ESSES ESSEMOS ESSEM ERA ERAS ERAMOS IDO IDA IDOS IDAS ENDO',
   'I':'O ES E IMOS IS EM I ISTE IU ISTES IRAM IA IAS IAMOS IEIS IAM A AS AMOS AIS AM ISSE ISSES ISSEMOS ISSEM IRA IRAS IRAMOS IDO IDA IDOS IDAS INDO'}
def conj(inf):
    t=inf[-2:];st=inf[:-2];v=t[0];out=[]
    if t not in('AR','ER','IR') or not st:return out
    def stems(nx):
        if v=='A' and nx=='E':
            if st.endswith('C'):return[st[:-1]+'QU']
            if st.endswith('G'):return[st+'U']
        if v!='A' and nx in'OA':
            if st.endswith('GU'):return[st[:-1]]
            if st.endswith('G'):return[st[:-1]+'J',st]
        return[st]
    for x in S[v].split():
        for b in stems(x[0]):out.append(b+x)
    for x in ['','EI','AS','A','EMOS','EIS','AO','IA','IAS','IAMOS','IEIS','IAM','ES','MOS','DES','EM']:out.append(inf+x)
    return out
verbos=[norm(w) for w,c in freq if w in lowset and re.search(r'(ar|er|ir)$',w) and c>=150]
for v in verbos:
    for f in conj(v):
        if ok(f):aceitas.add(f)
# palavras reais das legendas (conjugações irregulares, diminutivos, gírias): só as que aparecem bastante
for w,c in freq:
    n=norm(w)
    if c>=300 and re.fullmatch(r"[a-zà-ÿ]+",w) and ok(n):aceitas.add(n)

# ---------- respostas ----------
stop=set(norm(l.strip()) for l in open(STOP,encoding='utf-8') if l.strip()) if STOP else set()
stop|=set(norm(w) for w in """para pelo pela pelos pelas sobre entre contra desde durante após antes depois ainda apenas também então porque porém pois quando quanto quantos quantas onde como assim aqui agora sempre nunca muito muita muitos muitas pouco pouca poucos poucas todo toda todos todas tudo nada algo alguém ninguém cada outro outra outros outras mesmo mesma mesmos mesmas esse essa esses essas este esta estes estas isso isto aquele aquela aqueles aquelas aquilo nosso nossa nossos nossas vosso vossa dele dela deles delas meus minhas seus suas teus tuas qual quais talvez acima abaixo dentro fora perto longe embora enquanto senão sequer cerca através nenhum nenhuma vocês você senhor senhora okay tchau olá naquele naquela naqueles naquelas nisso nesse nessa neste nesta daquele daquela daquilo dessa desse deste desta disso disto oquê porquê cadê""".split())
fora=set(norm(w) for w in """porra porras caralho caralhos merda merdas bosta bostas cacete cacetes puta putas puto putos putaria foder fodido fodida fodidos fodidas foda fodas buceta bucetas piroca pirocas cuzão babaca babacas otário otária otários idiota idiotas imbecil cretino cretina desgraça desgraçado desgraçada vagabundo vagabunda safado safada corno corna cornos viado viados arrombado arrombada escroto escrota canalha cagar cagado cagada mijar mijo peido peidar xoxota rola trouxa panaca bunda bundas bundão putinha pentelho punheta broxa puteiro caguei fodeu
suruba anal esperma lascivo lasciva pênis vagina sexo sexy sexual sensual transar transa orgasmo pornô pornô erótico erótica prostituta prostituto estupro estuprar estuprador tesão tarado tarada mamilo mamilos seios peitos gostosa gostoso safadeza
bicha sapatão traveco retardado retardada aleijado mongol crioulo neguinho macaca
suicídio suicida nazista nazistas cocaína heroína crack drogado drogada
show best baby love sorry yeah hello fine cool okay noutro noutra noutros noutras numa numas nalgum nalguma sodomia""".split())
def verbal(n,infs=set(verbos)|set(norm(w) for w in low if re.search(r'(ar|er|ir)$',w))):
    SUF=['AVAMOS','ASSEMOS','ESSEMOS','ISSEMOS','ARIAMOS','ERIAMOS','IRIAMOS','AREMOS','EREMOS','IREMOS','ARAMOS','ERAMOS','IRAMOS','AVAM','AVAS','AVA','ARAM','ERAM','IRAM','AMOS','EMOS','IMOS','ASSEM','ESSEM','ISSEM','ASSE','ESSE','ISSE','ARIAM','ERIAM','IRIAM','ARIA','ERIA','IRIA','AREI','EREI','IREI','ARAO','ERAO','IRAO','ANDO','ENDO','INDO','ASTE','ESTE','ISTE','OU','EU','IU','EI','IAM']
    for s in SUF:
        if n.endswith(s) and len(n)>len(s)+1:
            st=n[:-len(s)]
            if any(st+t in infs for t in('AR','ER','IR')):return True
    for s in ('AS','AO','EMOS','EI','A'):  # futuro: irás, falarão
        if n.endswith(s) and n[:-len(s)] in infs and len(n[:-len(s)])>2 and s!='A':return True
    return False
def singular(w):
    for a,b in (('ões','ão'),('ães','ão'),('ãos','ão'),('ns','m'),('is','l'),('es',''),('s','')):
        if w.endswith(a) and w[:-len(a)]+b in lowset:return w[:-len(a)]+b
    return None
resp=[];seen=set();cortes=collections.Counter()
for rank,(w,c) in enumerate(freq,1):
    if w not in lowset:continue
    n=norm(w)
    if not ok(n) or n in seen:continue
    if c<300:cortes['raras']+=1;continue
    if n in stop:cortes['funcionais']+=1;continue
    if n in fora:cortes['impróprias']+=1;continue
    if verbal(n):cortes['verbo conjugado']+=1;continue
    seen.add(n);aceitas.add(n);resp.append((w,rank,c,singular(w)))
print('aceitas:',len(aceitas),sorted(collections.Counter(len(w) for w in aceitas).items()))
print('respostas:',len(resp),sorted(collections.Counter(len(norm(w)) for w,*_ in resp).items()),'| plurais:',sum(1 for r in resp if r[3]),'| cortes:',dict(cortes))

# ---------- palavras do dia ----------
# Lista FIXA e já embaralhada: o jogo usa a posição (nº do dia - 1). Para não mudar
# as palavras dos dias seguintes, depois de divulgar o jogo só acrescente no FIM.
# Fora da lista do dia: nomes próprios, palavras estrangeiras pouco usadas no Brasil, verbos conjugados,
# palavras funcionais, plurais sem marca e palavras sensíveis.
DIARIAS_FORA=set("""sugar quark hertz diana adele andes angel apolo argel bahia belém berta bruno cairo calum chile china conan congo creta césar dalai drago dumbo ebola egito elias erica falco guiné hadji henry irene japão jeová jimbo joana jorge juana judas leila leone lissa lucas lívia lúcia macau magda malta maria marta marte maxim miami milão moira nando nepal omaha paris patel paula paulo pedro petra pluto prius rambo sacha sarah siena silva simão sofia souza sudão suíça texas tiago tobin tomás vidal viena weber zorro átila édipo índia índio chico chica bento benta amaro alter tesla nobel noble morse graal apart beach break bueno clear color cream drive enter flash focus grand lobby maple modus mouse nylon pager pence petit prime robot round saint split spray strip super trade trans ultra facto quota chili chino rouge jumbo slide acusa apaga apoia beija cansa canta chega chora chove chupa corre corta cospe cruza deita desce dorme enche entra espia fecha ferra ferve ganha gasta lambe manda manja minta molha molhe monta morde pisca perca perde poupa pousa rasga resta range rompe ronca rouba salta sopra tenta tente torce torna treme trepa volte venha quero creio direi porei faria puder lemos sento íamos vamos dobre salve cuspo anima saído vindo feita atrás aonde donde daqui nisto afora aliás algum enfim invés quase tanto ontem recém oxalá qualé hurra civis fuzis erros notas meses gases calos vagos raros sucos dadas maços tacos fezes cagão negão negra negro veado bobão gatão bocão sêmen urina judeu judia lepra""".split())
import random
cand=sorted((w for w,r,c,s in resp if len(norm(w))==5 and not s and w not in DIARIAS_FORA), key=norm)
random.Random(20261210).shuffle(cand)
diarias=cand
print('palavras do dia:',len(diarias))

# ---------- limpeza das respostas ----------
# Continuam aceitas como palpite, mas não saem como resposta: verbos conjugados
# que escaparam do filtro (direi, porei, entra), palavras em inglês
# ou estrangeiras pouco usadas no Brasil (as do dia a dia, como jeans, hobby e
# shopping, ficam), nomes de pessoas e lugares e palavras sensíveis.
# (Feito depois das palavras do dia para não mudar a ordem delas.)
RESPOSTAS_FORA=set("""john henry super miss victor blue twitter doctor bang benjamin beach grand boom back drive yang here bond sugar render round saint laurel milo stripper maxwell newton oxford ranger center pope soul rush lulu live bull stress line silva bridge ultra hippie prime playboy break chili lingerie viking ecstasy kilo made color tori demo fracas gangster single apache casino prem scooter pascal palace orange quark western gear jacuzzi sage gaze gate part pager double minivan trade blazer topless rave bureau magazine plus maple jingle angelica faro step taro jumbo bronco bueno valise mail marine maxim petit sire pence cream cannabis robot balboa premier java tear magneto clear dumbo spin tape sector doll solano brie peri sapiens souvenir picador mile lira boutique panzer zombie mojo self hertz watt enter jinx terrier corona limo dorado opal focus triple pool landau apart split alter mignon leone quantum service juju pili shows campbell beatles watts cullen kemp bordeaux lear lyme sellers bismarck paul paris sarah texas sara carlos lucas boston miami pedro diana nora rita miguel juan vanessa paula melissa bruno trevor indiana erica helena isabel lana vera dali sofia einstein regina rafael marcos irene ricardo jorge marta stevens carolina manuel amelia roberto fernando santiago portland eduardo nevada otis elias reno abel vernon raul lila tito adele nobel olga rodrigo chile tobias jamaica madonna petra mari cairo leila dino nero raquel roberta mariana delgado congo viagra weber malta marisa moira omaha rama bristol toledo casanova clarissa adelaide elvira santana berta bernardo matilda patel rambo macias zorro sancho nestor georgina juarez navarro quixote medina eugenia hermes conan zulu macau alcatraz juliana lala gaia acapulco andes mariano caracas sabina zola ebola soto angola juana minerva rodolfo cali dalai prius dresden mali punjabi nepal hortense molina napa nazi ariadne vidal comanche barbados honduras pluto velcro inca bahia nara carmelo iago jeremias bronte nola isabela asperger baal siena navajo jesus judas messias israel brasil portugal europa roma cuba alabama amazonas ganges teresa castro batista nina luna eros mimi tate mona aids herpes overdose genital vaginal negro negros veado veados entra tira virá dará cheira chora gira empurra separa agarra sopra alegra retira ferra assombra estoura espirra pendura esfria irás saberá faria vamos íamos lemos pomos direi porei tomara pras hurra jérsei chai maria joão napoleão salomão adão abraão sansão simão sião sudão japão milão áustria hungria plutão paraguai uruguai alcorão negão cagão gostosão""".split())
# Mais nomes de pessoas que apareciam como resposta no Clássico (NANDO, CAIO...).
# Ficam os que também são palavras comuns: clara, glória, graça, lima, linda, neto, pele, violeta...
RESPOSTAS_FORA|=set("""antônio bibi caio camila catarina chico cláudio cris césar fifi filipe henrique inês joana joaquim josé lili luciana luís lívia lúcia madalena manu marcela mateus milena moisés nando noel paulo rebeca tiago tomás verônica vicente álvaro""".split())
resp=[r for r in resp if r[0] not in RESPOSTAS_FORA]
# Palavras ofensivas (ferramentas/bloqueio.txt) não entram nem como palpite; as de
# ferramentas/so-palpite.txt valem como palpite, mas nunca como resposta nem Palavra do dia.
# As mesmas listas são aplicadas às listas prontas por ferramentas/filtra_palavras.py.
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from filtra_palavras import bloqueadas,so_palpite
BLOQUEIO=bloqueadas();SO_PALPITE=so_palpite()
aceitas=(aceitas-BLOQUEIO)|SO_PALPITE
resp=[r for r in resp if norm(r[0]) not in BLOQUEIO|SO_PALPITE]
diarias=[w for w in diarias if norm(w) not in BLOQUEIO|SO_PALPITE]
print('respostas depois da limpeza:',len(resp))
FONTES='Dicionário: pythonprobr/palavras (LibreOffice, MPL-2.0). Frequência: hermitdave/FrequencyWords, de Hermit Dave (OpenSubtitles, CC BY-SA 4.0).'
LICENCAS='Este arquivo é derivado das listas acima e é distribuído sob as mesmas licenças: MPL-2.0 (https://mozilla.org/MPL/2.0/) e CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Detalhes em LICENCAS/LEIAME.txt.'
ALTERACOES='Acentos removidos, maiúsculas, só palavras de 4 a 8 letras, conjugações regulares acrescentadas; respostas filtradas por frequência, sem palavras funcionais, impróprias ou verbos conjugados. Gerado por ferramentas/gera_palavras.py.'
por=collections.defaultdict(list)
for w in sorted(aceitas):por[len(w)].append(w)
# As listas de 7 e 8 letras são as maiores (2/3 do total): ficam em arquivos à
# parte, que o jogo baixa depois de abrir. Assim a primeira visita fica leve.
SEPARADOS=(7,8)
out={'versao':1,'fontes':FONTES,'licencas':LICENCAS,'alteracoes':ALTERACOES,
     'aceitas':{str(L):''.join(v) for L,v in sorted(por.items()) if L not in SEPARADOS},
     'extras':list(SEPARADOS),
     'respostas':' '.join(w+('*' if s else '') for w,r,c,s in resp)}
# Candidatas a Palavra do dia: ficam fora do jogo (o servidor sorteia a ordem
# secreta a partir delas com gera_supabase.py), para não facilitar trapaça.
with open('ferramentas/diarias.txt','w',encoding='utf-8') as f: f.write(' '.join(diarias)+'\n')
json.dump(out,open('palavras.json','w'),ensure_ascii=False,separators=(',',':'))
for L in SEPARADOS:
    json.dump({'fontes':FONTES,'licencas':LICENCAS,'aceitas':''.join(por[L])},
              open(f'palavras-{L}.json','w'),ensure_ascii=False,separators=(',',':'))
with open('respostas_para_revisar.csv','w',newline='',encoding='utf-8-sig') as f:
    wr=csv.writer(f,delimiter=';');wr.writerow(['palavra','letras','posição na frequência','ocorrências','plural de','manter? (s/n)'])
    for w,r,c,s in resp:wr.writerow([w,len(norm(w)),r,c,s or '',''])
import os;print('palavras.json:',os.path.getsize('palavras.json'),'bytes')

