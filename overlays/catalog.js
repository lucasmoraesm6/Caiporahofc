/* CAIPORAH OVERLAYS — catálogo consolidado.
   Cada overlay existe UMA vez. Variações = layout + preset + estilo + paleta (todas por parâmetro de URL). */
(function(){
const L=(...a)=>a.map(x=>x.split(':'));
window.CAIPORAH={
 styles:L('classico:Clássico','neon:Neon','prata:Prata premium','glass:Glass','esports:Esports','minimal:Minimalista','cyber:Cyber','pulse:Pulse','royal:Royal','aurora:Aurora','matrix:Matrix','retro:Retrô pixel'),
 palettes:{purple:['#a78bfa','#eee3ff','#5030a0'],gold:['#e8bd63','#fff0b8','#91631f'],red:['#ff4b61','#ffc0c8','#8f1525'],blue:['#4d9cff','#c3e0ff','#174b9b'],cyan:['#00d9e8','#b9fbff','#087985'],pink:['#ff65b4','#ffd1e8','#a62a70'],green:['#20d98a','#b6ffdc','#087b4b'],orange:['#ff963f','#ffddb8','#9a4a12'],ice:['#c6d6e5','#ffffff','#526c86'],white:['#eeeeee','#ffffff','#777777'],lime:['#b7ed32','#edffac','#5f8510'],bronze:['#b87945','#edc29c','#75401f']},
 anchors:L('tl:Topo esquerda','tc:Topo centro','tr:Topo direita','ml:Meio esquerda','c:Centro','mr:Meio direita','bl:Base esquerda','bc:Base centro','br:Base direita'),
 /* Links antigos continuam funcionando: id antigo -> [overlay novo, parâmetros] */
 aliases:{
  'livepix-alert':['lpalert'],'livepix-qr':['qr'],'goal':['lpgoal'],pix:['lpalert'],
  live:['live'],break:['scene',{preset:'break'}],starting:['scene',{preset:'starting'}],ending:['scene',{preset:'ending'}],offline:['scene',{preset:'offline'}],brb:['scene',{preset:'brb'}],victory:['scene',{preset:'victory'}],defeat:['scene',{preset:'defeat'}],
  newfollower:['alert',{preset:'seguidor'}],subscriber:['alert',{preset:'inscrito'}],donation:['alert',{preset:'doacao'}],member:['alert',{preset:'membro'}],host:['alert',{preset:'host'}],raid:['alert',{preset:'raid'}],cheer:['alert',{preset:'bits'}],
  followergoal:['goalbar',{preset:'seguidores'}],subgoal:['goalbar',{preset:'inscritos'}],donationgoal:['goalbar',{preset:'doacoes'}],
  recentfollower:['stat',{preset:'ultimo-seguidor'}],recentsub:['stat',{preset:'ultimo-inscrito'}],recentdonation:['stat',{preset:'ultimo-apoio'}],topdonor:['stat',{preset:'maior-apoiador'}],'viewer-count':['stat',{preset:'espectadores'}],'kill-counter':['stat',{preset:'kills'}],'win-counter':['stat',{preset:'vitorias'}],mvp:['stat',{preset:'mvp'}],
  'stream-title':['panel',{preset:'titulo'}],'game-info':['panel',{preset:'jogo'}],tournament:['panel',{preset:'torneio'}],
  schedule:['list',{preset:'agenda'}],rules:['list',{preset:'regras'}],
  chatbox:['chat'],'chat-compact':['chat',{layout:'compacto'}],'chat-highlight':['quote'],
  versus:['score',{layout:'confronto'}],scoreboard:['score'],'team-red':['score',{layout:'lateral'}],'team-blue':['score',{layout:'lateral'}],
  'match-start':['banner',{preset:'partida'}],'latest-event':['banner',{preset:'evento'}],milestone:['banner',{preset:'marco'}],
  instagram:['social',{preset:'instagram'}],youtube:['social',{preset:'youtube'}],tiktok:['social',{preset:'tiktok'}],discord:['social',{preset:'discord'}],sponsor:['sponsors'],
  'corner-logo':['watermark',{layout:'logo'}]
 },
 /* preset: [id, rótulo, {campos}] */
 overlays:[
 {id:'lpalert',name:'Alerta LivePix',cat:'LivePix',anchor:'tr',live:1,desc:'Alerta em tempo real de apoios e mensagens, com fila, som, faixas de valor e 7 layouts.',
  layouts:L('cartao:Cartão','central:Central','topo:Banner de topo','faixa:Faixa inferior','lateral:Lateral alta','compacto:Compacto','palco:Palco com confete'),
  fields:['titulo','duracao','duracaograndes','destaque','minimo','eventos','som','volume','somurl','voz','maxmsg','intervalo','apiurl','modo','widgeturl']},
 {id:'qr',name:'QR Code Pix',cat:'LivePix',anchor:'br',desc:'QR de livepix.gg/caiporah em 17 layouts animados.',
  layouts:L('0:Card de apoio','1:Moldura neon giratória','2:Aba lateral PIX','3:Banner com faixa','4:Meta de doação','5:Alerta central com partículas','6:Scanner a laser','7:Ingresso PIX','8:Holograma HUD','9:Cartão giratório 3D','10:Ondas de pulso','11:Gamer HUD','12:Mini canto com seta','13:Letreiro neon','14:Retrô pixel','15:Notificação com sino','16:Tela de apoio grande'),
  fields:['titulo','texto','marca','valor'],noStyle:1,defAnchor:{0:'br',1:'br',2:'mr',3:'bc',4:'bl',5:'c',6:'br',7:'bl',8:'mr',9:'br',10:'br',11:'bl',12:'tr',13:'br',14:'bl',15:'tr',16:'c'}},
 {id:'lpgoal',name:'Meta LivePix (widget oficial)',cat:'LivePix',anchor:'c',desc:'Meta oficial do LivePix dentro de uma moldura personalizável.',
  layouts:L('moldura:Moldura estilizada','limpo:Sem moldura'),fields:['widgeturl','largura','altura']},
 {id:'goalbar',name:'Barra de meta',cat:'Metas',anchor:'bc',desc:'Meta de apoio, seguidores, inscritos ou doações. Pode ler o total real do LivePix.',
  layouts:L('barra:Barra','circular:Circular','vertical:Vertical','compacta:Compacta'),
  presets:[['apoio','Apoio',{titulo:'META DE APOIO',texto:'Ajude a live a crescer',icone:'💜'}],['seguidores','Seguidores',{titulo:'META DE SEGUIDORES',texto:'Falta pouco!',icone:'👥'}],['inscritos','Inscritos',{titulo:'META DE INSCRITOS',texto:'Obrigado por apoiar',icone:'⭐'}],['doacoes','Doações',{titulo:'META DE DOAÇÕES',texto:'Arrecadação da live',icone:'💰'}]],
  fields:['titulo','texto','atual','meta','valor','dados','apiurl']},
 {id:'lower',name:'Nome do streamer',cat:'Identidade',anchor:'bl',desc:'Identificação com nome, canal e subtítulo.',
  layouts:L('barra:Barra de nome','etiqueta:Etiqueta','cracha:Crachá','perfil:Perfil circular','vertical:Vertical'),fields:['nome','marca','titulo','texto']},
 {id:'ticker',name:'Faixa rolante',cat:'Identidade',anchor:'bc',desc:'Texto rolante para avisos e chamadas.',
  layouts:L('barra:Barra cheia','flutuante:Flutuante','topo:Barra no topo'),fields:['marca','texto','rolagem','movimento']},
 {id:'live',name:'Selo ao vivo',cat:'Identidade',anchor:'tr',desc:'Indicador de transmissão ao vivo.',
  layouts:L('pilula:Pílula','bandeira:Bandeira','ponto:Só ponto'),fields:['titulo','nome']},
 {id:'watermark',name:'Marca d\'água / logo',cat:'Identidade',anchor:'br',desc:'Assinatura discreta ou logo do canal no canto.',
  layouts:L('texto:Texto','logo:Logo','selo:Selo'),fields:['marca']},
 {id:'camera',name:'Moldura de câmera',cat:'Câmera',anchor:'br',desc:'Moldura transparente para webcam.',
  layouts:L('moldura:Moldura','cantos:Cantos HUD','neon:Neon','duplo:Borda dupla'),fields:['largura','altura','marca']},
 {id:'scene',name:'Tela de cena',cat:'Telas',anchor:'c',full:1,desc:'Começando, intervalo, volto já, encerramento, offline, vitória ou derrota.',
  layouts:L('central:Central','dividida:Dividida','cinema:Cinema','minimal:Minimalista'),
  presets:[['starting','Estamos começando',{titulo:'ESTAMOS COMEÇANDO',texto:'A live já vai começar',icone:'🚀'}],['break','Intervalo',{titulo:'INTERVALO',texto:'Já voltamos',icone:'☕'}],['brb','Volto já',{titulo:'VOLTO JÁ',texto:'Fique por aqui',icone:'⏳'}],['ending','Encerramento',{titulo:'OBRIGADO POR ASSISTIR',texto:'Até a próxima live',icone:'👋'}],['offline','Canal offline',{titulo:'OFFLINE',texto:'Nos vemos em breve',icone:'🌙'}],['victory','Vitória',{titulo:'VITÓRIA',texto:'GG!',icone:'🏆'}],['defeat','Derrota',{titulo:'DERROTA',texto:'Na próxima vamos virar',icone:'💪'}]],
  fields:['marca','titulo','texto','numero']},
 {id:'countdown',name:'Contagem regressiva',cat:'Telas',anchor:'c',desc:'Contagem real em mm:ss ou hh:mm:ss.',
  layouts:L('grande:Grande','barra:Barra','canto:Canto'),fields:['marca','titulo','numero','texto']},
 {id:'alert',name:'Alerta de evento',cat:'Alertas',anchor:'c',desc:'Seguidor, inscrito, membro, host, raid ou bits. Disparo manual por link (para integrações).',
  layouts:L('central:Central','topo:Banner de topo','lateral:Lateral','faixa:Faixa'),
  presets:[['seguidor','Novo seguidor',{titulo:'NOVO SEGUIDOR',texto:'Bem-vindo à comunidade!',icone:'👥'}],['inscrito','Novo inscrito',{titulo:'NOVO INSCRITO',texto:'Obrigado pelo apoio!',icone:'⭐'}],['doacao','Doação',{titulo:'NOVA DOAÇÃO',texto:'Que apoio incrível!',icone:'💜'}],['membro','Novo membro',{titulo:'NOVO MEMBRO',texto:'Bem-vindo ao clube!',icone:'🎖️'}],['host','Host',{titulo:'NOVO HOST',texto:'Obrigado por compartilhar!',icone:'📣'}],['raid','Raid',{titulo:'RAID RECEBIDA',texto:'Sejam bem-vindos!',icone:'⚔️'}],['bits','Bits',{titulo:'BITS RECEBIDOS',texto:'Valeu pelo apoio!',icone:'💎'}]],
  fields:['nome','titulo','texto','valor']},
 {id:'stat',name:'Destaque / contador',cat:'Widgets',anchor:'tl',desc:'Último seguidor, último apoio, maior apoiador, espectadores, kills, vitórias, MVP. Apoios podem ser reais.',
  layouts:L('cartao:Cartão','linha:Linha','grande:Número grande'),
  presets:[['ultimo-apoio','Último apoio (LivePix)',{titulo:'ÚLTIMO APOIO',nome:'—',icone:'💜',dados:'livepix'}],['maior-apoiador','Maior apoiador (LivePix)',{titulo:'MAIOR APOIADOR',nome:'—',icone:'👑',dados:'livepix'}],['ultimo-seguidor','Último seguidor',{titulo:'ÚLTIMO SEGUIDOR',nome:'Fulano',icone:'👥'}],['ultimo-inscrito','Último inscrito',{titulo:'ÚLTIMO INSCRITO',nome:'Fulano',icone:'⭐'}],['espectadores','Espectadores',{titulo:'AO VIVO',nome:'128',icone:'👁️'}],['kills','Eliminações',{titulo:'ELIMINAÇÕES',nome:'12',icone:'🎯'}],['vitorias','Vitórias',{titulo:'VITÓRIAS',nome:'3',icone:'🏆'}],['mvp','MVP',{titulo:'MVP',nome:'Jogador',icone:'🥇'}]],
  fields:['titulo','nome','texto','dados','apiurl']},
 {id:'panel',name:'Painel de informação',cat:'Widgets',anchor:'tl',desc:'Título da live, jogo atual ou torneio.',
  layouts:L('cartao:Cartão','barra:Barra'),
  presets:[['titulo','Título da live',{titulo:'TÍTULO DA LIVE',nome:'Conversa com a comunidade',texto:'Categoria'}],['jogo','Jogo atual',{titulo:'JOGANDO AGORA',nome:'Nome do jogo',texto:'Sessão ao vivo'}],['torneio','Torneio',{titulo:'TORNEIO',nome:'Copa CAIPORAH',texto:'Fase de grupos'}]],fields:['marca','titulo','nome','texto']},
 {id:'list',name:'Lista',cat:'Widgets',anchor:'tl',desc:'Agenda da semana, regras do chat ou lista livre.',
  layouts:L('cartao:Cartão','compacta:Compacta'),
  presets:[['agenda','Agenda da semana',{titulo:'AGENDA DA SEMANA',linha1:'SEG · 20h — Bate-papo',linha2:'QUA · 20h — Jogos',linha3:'SEX · 21h — Live especial'}],['regras','Regras do chat',{titulo:'REGRAS DO CHAT',linha1:'Respeite todos',linha2:'Sem spoilers',linha3:'Divirta-se'}],['livre','Lista livre',{titulo:'LISTA',linha1:'Item 1',linha2:'Item 2',linha3:'Item 3'}]],fields:['marca','titulo','linha1','linha2','linha3']},
 {id:'quote',name:'Frase / mensagem em destaque',cat:'Chat',anchor:'c',desc:'Frase da live ou mensagem especial do chat.',
  layouts:L('aspas:Aspas','faixa:Faixa'),fields:['texto','nome']},
 {id:'chat',name:'Caixa de chat',cat:'Chat',anchor:'bl',desc:'Área visual para mensagens do chat.',
  layouts:L('cartao:Cartão','compacto:Compacto'),fields:['titulo','nome','texto','linha1','linha2']},
 {id:'banner',name:'Banner de anúncio',cat:'Widgets',anchor:'tc',desc:'Marco da comunidade, último evento ou partida iniciada.',
  layouts:L('topo:Topo','central:Central','faixa:Faixa'),
  presets:[['marco','Marco da comunidade',{titulo:'MARCO ATINGIDO',texto:'Obrigado, comunidade!',icone:'🎉'}],['evento','Último evento',{titulo:'ÚLTIMO EVENTO',texto:'Novidade na live',icone:'📣'}],['partida','Partida iniciada',{titulo:'PARTIDA INICIADA',texto:'Boa sorte!',icone:'🎮'}]],fields:['marca','titulo','texto']},
 {id:'score',name:'Placar / confronto',cat:'Gamer',anchor:'tc',desc:'Placar, confronto A x B ou painel de equipe.',
  layouts:L('topo:Placar de topo','lateral:Placar lateral','mini:Mini placar','confronto:Confronto central','cronometro:Com cronômetro'),fields:['timea','timeb','scorea','scoreb','numero','corA','corB']},
 {id:'social',name:'Redes sociais',cat:'Social',anchor:'tr',desc:'Instagram, YouTube, TikTok, Discord, Twitch, Kick, X ou WhatsApp.',
  layouts:L('cartao:Cartão','pilula:Pílula','icone:Só ícone','lista:Lista (3 redes)'),
  presets:[['instagram','Instagram',{titulo:'INSTAGRAM',nome:'@caiporah',icone:'📸'}],['youtube','YouTube',{titulo:'YOUTUBE',nome:'/caiporah',icone:'▶️'}],['tiktok','TikTok',{titulo:'TIKTOK',nome:'@caiporah',icone:'🎵'}],['discord','Discord',{titulo:'DISCORD',nome:'discord.gg/caiporah',icone:'💬'}],['twitch','Twitch',{titulo:'TWITCH',nome:'/caiporah',icone:'🟣'}],['kick','Kick',{titulo:'KICK',nome:'/caiporah',icone:'🟢'}],['x','X / Twitter',{titulo:'X',nome:'@caiporah',icone:'✖️'}],['whatsapp','WhatsApp',{titulo:'WHATSAPP',nome:'Canal da live',icone:'📱'}]],
  fields:['titulo','nome','texto','linha1','linha2','linha3']},
 {id:'sponsors',name:'Patrocinadores',cat:'Social',anchor:'bc',desc:'Área para marcas parceiras.',
  layouts:L('faixa:Faixa','grade:Grade'),fields:['titulo','linha1','linha2','linha3']}
 ]
};
})();
(function(){
const C=window.CAIPORAH;
C.defs={
 lower:{nome:'Seu Nome',marca:'CAIPORAH',texto:'Streamer · Criador de conteúdo',icone:'🎮'},
 ticker:{marca:'CAIPORAH',texto:'Siga o canal · Apoie via Pix em livepix.gg/caiporah · Obrigado por assistir!'},
 live:{titulo:'AO VIVO',nome:'CAIPORAH'},watermark:{marca:'CAIPORAH'},camera:{largura:'640',altura:'480'},
 scene:{marca:'CAIPORAH'},countdown:{marca:'CAIPORAH',titulo:'COMEÇA EM',numero:'05:00',texto:'Já vai começar!'},
 alert:{nome:'Nome do usuário',valor:''},stat:{},panel:{marca:'CAIPORAH'},list:{marca:'CAIPORAH'},
 quote:{texto:'Obrigado por fazer parte da comunidade!',nome:'CAIPORAH'},
 chat:{titulo:'CHAT',nome:'Visitante',texto:'Essa live está incrível!',linha1:'CAIPORAH: Seja bem-vindo!',linha2:''},
 banner:{marca:'CAIPORAH'},
 score:{timea:'CAIPORAH',timeb:'OPONENTE',scorea:'0',scoreb:'0',numero:'10:00',corA:'#ff4b61',corB:'#4d9cff'},
 social:{texto:'Siga e acompanhe!',linha1:'📸 @caiporah',linha2:'▶️ /caiporah',linha3:'💬 discord.gg/caiporah'},
 sponsors:{titulo:'PATROCINADORES',linha1:'MARCA 01',linha2:'MARCA 02',linha3:'MARCA 03'},
 goalbar:{valor:'63',dados:'manual'},
 lpalert:{widgeturl:'https://widget.livepix.gg/embed/838f81fb-f135-44de-9117-490faea3e71d'},
 qr:{titulo:'APOIE A LIVE',texto:'Escaneie e apoie via Pix',marca:'CAIPORAH',valor:'63'},
 lpgoal:{largura:'1000',altura:'300',widgeturl:'https://widget.livepix.gg/embed/94cc2362-d0a9-45b4-8e4a-8059c0889b28'}
};
/* campo: [rótulo, tipo, padrão] — tipos: text, number, url, color, select:a,b */
C.fieldDefs={
 nome:['Nome / valor principal','text','Seu Nome'],marca:['Marca / canal','text','CAIPORAH'],titulo:['Título','text',''],texto:['Mensagem / texto','text',''],
 icone:['Ícone (emoji)','text','✦'],valor:['Progresso (%)','text','63'],atual:['Valor atual (R$)','number',''],meta:['Meta (R$)','number',''],
 numero:['Tempo (mm:ss ou hh:mm:ss)','text','05:00'],timea:['Equipe A','text','CAIPORAH'],timeb:['Equipe B','text','OPONENTE'],scorea:['Placar A','number','0'],scoreb:['Placar B','number','0'],
 corA:['Cor equipe A','color','#ff4b61'],corB:['Cor equipe B','color','#4d9cff'],linha1:['Linha 1','text',''],linha2:['Linha 2','text',''],linha3:['Linha 3','text',''],
 rolagem:['Velocidade da rolagem (seg.)','number','18'],movimento:['Movimento da faixa','select:yes,no','yes'],largura:['Largura (px)','number',''],altura:['Altura (px)','number',''],
 widgeturl:['URL do widget oficial LivePix','url',''],apiurl:['API de eventos (Worker)','url','https://caiporah-livepix-api.lucasmoraes-m2.workers.dev/api/events'],
 dados:['Fonte dos dados','select:manual,livepix','manual'],
 duracao:['Tempo visível (seg.)','number','12'],duracaograndes:['Tempo visível — apoio grande (seg.)','number','20'],destaque:['Apoio grande a partir de (R$)','number','50'],minimo:['Valor mínimo para exibir (R$)','number','0'],
 eventos:['Eventos exibidos','select:mensagens,pagamentos,todos','mensagens'],som:['Som do alerta','select:on,off','on'],volume:['Volume (%)','number','70'],somurl:['URL de som próprio (opcional)','url',''],
 voz:['Ler mensagem em voz alta','select:off,on','off'],maxmsg:['Máx. de caracteres da mensagem','number','140'],intervalo:['Consulta à API (seg.)','number','4'],modo:['Modo do alerta','select:personalizado,oficial','personalizado']
};
})();
