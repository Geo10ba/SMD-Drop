/**
 * whatsappObjectionSimulator.js
 * Simulador de Respostas no WhatsApp para quebra de objeções de clientes finais.
 * Gera 3 abordagens psicológicas (Empática, Autoridade/Técnica, Urgência/Fechamento)
 * formatadas com sintaxe nativa do WhatsApp (*negrito*, emojis e quebras limpas).
 */

export const PRESET_OBJECTIONS = [
  {
    id: 'preco',
    label: '🏷️ "Achei caro / Na concorrência tem mais barato"',
    customerQuote: 'Gostei bastante, mas achei um pouco caro... vi outro vendedor fazendo por menos.',
    category: 'Vendas & Negociação'
  },
  {
    id: 'frete',
    label: '🚚 "O frete ficou muito alto para o meu CEP"',
    customerQuote: 'Adorei a peça, mas o frete pro meu endereço deu quase o preço do produto!',
    category: 'Vendas & Negociação'
  },
  {
    id: 'avaria',
    label: '📦 "Tenho medo de comprar e quebrar no caminho"',
    customerQuote: 'Fiquei com receio... se quebrar no transporte dos Correios ou transportadora, como fica?',
    category: 'Vendas & Segurança'
  },
  {
    id: 'prazo',
    label: '⏳ "Qual o prazo de entrega? Preciso urgente"',
    customerQuote: 'Preciso disso até sexta-feira sem falta para um aniversário, dá tempo?',
    category: 'Vendas & Prazos'
  },
  {
    id: 'ponteiro',
    label: '🕰️ "O ponteiro do relógio veio solto (Pós-Venda)"',
    customerQuote: 'Abri a caixa e o ponteiro do relógio está solto, veio com defeito?',
    category: 'Pós-Venda & Suporte'
  },
  {
    id: 'pelicula',
    label: '✨ "O acrílico parece fosco ou riscado (Película)"',
    customerQuote: 'Achei que o acrílico fosse espelhado, mas parece fosco e sem brilho...',
    category: 'Pós-Venda & Suporte'
  },
  {
    id: 'personalizado',
    label: '🎨 "Vocês fazem com meu nome / logotipo?"',
    customerQuote: 'Dá pra colocar o meu nome ou a logo da minha empresa? Como funciona a arte?',
    category: 'Vendas & Personalização'
  },
  {
    id: 'confianca',
    label: '🛡️ "Vocês são confiáveis? Tem garantia de fábrica?"',
    customerQuote: 'Nunca comprei pela internet com vocês, é confiável? Como funciona se der defeito?',
    category: 'Vendas & Garantia'
  }
];

/**
 * Gera as 3 respostas psicológicas prontas para WhatsApp
 */
export function generateObjectionScripts({ objectionId = 'preco', customText = '', productName = '', clientName = '' }) {
  const greeting = clientName ? `Olá, *${clientName}*! Tudo bem? 😊` : `Olá! Tudo bem? 😊`;
  const prod = productName || 'sua peça';

  // Se o usuário digitou texto livre, detecta inteligentemente o tema da mensagem
  let effectiveId = objectionId;
  if (customText) {
    const low = customText.toLowerCase();
    if (low.includes('ponteiro') || low.includes('relógio') || low.includes('relogio') || low.includes('mecanismo') || low.includes('tic tac') || low.includes('máquina') || low.includes('maquina')) {
      effectiveId = 'ponteiro';
    } else if (low.includes('película') || low.includes('pelicula') || low.includes('fosco') || low.includes('riscad') || low.includes('embaçad') || low.includes('arranhao')) {
      effectiveId = 'pelicula';
    } else if (low.includes('led') || low.includes('neon') || low.includes('fonte') || low.includes('não acende') || low.includes('nao acende') || low.includes('bivolt')) {
      effectiveId = 'led_nao_liga';
    } else if (low.includes('quebr') || low.includes('rachad') || low.includes('trincad') || low.includes('avari')) {
      effectiveId = 'avaria';
    } else if (low.includes('caro') || low.includes('desconto') || low.includes('preço') || low.includes('preco') || low.includes('menos')) {
      effectiveId = 'preco';
    } else if (low.includes('frete') || low.includes('cep') || low.includes('envio')) {
      effectiveId = 'frete';
    } else if (low.includes('prazo') || low.includes('demor') || low.includes('aniversário') || low.includes('aniversario') || low.includes('urgente')) {
      effectiveId = 'prazo';
    }
  }

  switch (effectiveId) {
    case 'ponteiro':
      return {
        title: 'Suporte de Montagem: Ponteiro do Relógio Solto',
        approaches: [
          {
            type: 'empática',
            badge: '🛠️ Passo a Passo Fácil (Encaixe Rápido)',
            subtitle: 'Tranquiliza o cliente explicando que é encaixe por pressão para não entortar',
            text: `${greeting}\n\nPode ficar super tranquilo(a)! Não é defeito, é super normal e fácil de resolver. 😊\n\nComo os ponteiros são de alumínio fino e delicado, eles são *projetados para encaixe por pressão no eixo da máquina quartzo* justamente para não entortarem com o balanço do transporte dos Correios.\n\n✨ *Para encaixar leva menos de 10 segundos:*\n1️⃣ Encaixe primeiro o *ponteiro menor (horas)* virado para cima (apontando para o 12) e aperte levemente com o polegar no centro até fixar;\n2️⃣ Em seguida, encaixe o *ponteiro maior (minutos)* também apontando para o 12 e pressione suavemente;\n3️⃣ Por último, coloque o *ponteiro fininho (segundos)* no pino central.\n\nDepois é só colocar uma pilha AA nova e regular o horário pela *rosca giratória atrás da máquina*! Me avisa se deu certinho aí? ⏰👍`
          },
          {
            type: 'autoridade',
            badge: '🎥 Suporte VIP & Vídeo Demonstrativo',
            subtitle: 'Oferece vídeo curto e assistência humana direta',
            text: `${greeting}\n\nOpa, que bom que me avisou! Isso é bem simples de ajustar. 👍\n\nA máquina dos nossos relógios tem o eixo de pressão de alta precisão. Caso ele tenha se soltado no caminho, basta reposicionar os ponteiros no pino central pressionando de leve com o dedo.\n\n📱 *Quer que eu te mande um vídeo curtinho de 15 segundos mostrando como é fácil o encaixe?* É só me confirmar que te mando agora mesmo!`
          },
          {
            type: 'fechamento',
            badge: '🛡️ Garantia Fabril Total (Reposição se Danificado)',
            subtitle: 'Garante a troca imediata caso o pino esteja quebrado',
            text: `${greeting}\n\nFique 100% tranquilo(a)! Você comprou com *Garantia Total de Fábrica*.\n\nSe ao tentar encaixar você notar que o pino ou o ponteiro quebrou ou amassou no transporte, não se preocupe: *nós enviamos um kit de ponteiros ou mecanismo novinho para você sem nenhum custo adicional*!\n\nDá uma olhadinha no encaixe e me avisa aqui que a gente resolve na hora para você. Nosso compromisso é ver sua parede linda! 🤝`
          }
        ]
      };

    case 'pelicula':
      return {
        title: 'Suporte Técnico: Película Protetora do Acrílico',
        approaches: [
          {
            type: 'empática',
            badge: '✨ O Segredo do Brilho (Película Invisível)',
            subtitle: 'Explica que o fosco é apenas a película plástica de fábrica',
            text: `${greeting}\n\nPode comemorar porque a sua peça está perfeita! 😍✨\n\nEssa aparência fosca ou leitosa é na verdade uma *película plástica protetora de fábrica* bem fininha que aplicamos sobre o acrílico espelhado para não riscar nem marcar dedo durante o corte a laser e o transporte.\n\n👉 *Como remover:* Com a pontinha da unha ou uma fita adesiva, puxe a beiradinha da película em um dos cantos e puxe devagar. Você vai ver o *efeito espelho cristalino brilhante e impecável* aparecer na hora!\n\nFaz o teste aí e me conta o que achou do brilho! Tenho certeza que vai amar! 💎`
          },
          {
            type: 'autoridade',
            badge: '🛡️ Proteção Industrial de Fábrica',
            subtitle: 'Destaca que a fábrica envia blindado para conservação',
            text: `${greeting}\n\nIsso acontece com frequência! O acrílico espelhado que utilizamos é o nobre *Cast Virgem*, e ele vem de fábrica com uma película transparente/azulada anti-risco de alta proteção.\n\nAssim que você remover essa película protetora, a peça revela todo o reflexo nítido de espelho nobre. Me manda uma foto depois de tirar para eu ver como ficou na sua parede? 📸🌟`
          },
          {
            type: 'fechamento',
            badge: '🤝 Suporte e Acompanhamento',
            subtitle: 'Se coloca à disposição para qualquer dúvida de fixação',
            text: `${greeting}\n\nNão se preocupe, é só puxar a película protetora transparente da frente! Ela serve justamente para garantir que você seja a primeira pessoa a ver o espelho 100% novinho.\n\nQualquer dificuldade para puxar a pontinha me avisa aqui que te auxilio na hora! 😉`
          }
        ]
      };
    case 'preco':
      return {
        title: 'Objeção de Preço ("Achei Caro")',
        approaches: [
          {
            type: 'empática',
            badge: '🤝 Conexão & Valor Emocional',
            subtitle: 'Foca no valor percebido, acabamento e satisfação a longo prazo',
            text: `${greeting}\n\nSuper compreendo a sua preocupação! Hoje na internet existem opções de todos os tipos, mas o que faz a nossa ${prod} ser tão especial é que ela é fabricada com *Acrílico Cast Nobre* e acabamento espelhado de verdade, e não plástico comum que desbota ou risca em poucos dias.\n\n✨ Quem compra se apaixona pelo brilho e pela presença na decoração. É uma peça feita para durar anos com cara de nova!\n\nPosso separar a sua para fabricação hoje? 🎁`
          },
          {
            type: 'autoridade',
            badge: '🛡️ Autoridade Fabril & Garantia',
            subtitle: 'Justifica cada centavo com material nobre, corte laser e nota fiscal',
            text: `${greeting}\n\nFaz total sentido pesquisar! O segredo da nossa diferença de preço está na *matéria-prima de fábrica*:\n\n✔️ *Acrílico Cast Virgem 100% puro* (corte a laser milimétrico, bordas lisas sem rebarbas)\n✔️ Fita de fixação de alta adesão original\n✔️ Embalagem industrial triplo impacto (não quebra no transporte)\n✔️ *Nota Fiscal e Garantia Total de Fábrica*\n\nPeças muito baratas costumam usar sobras de plástico reciclado ou MDF frágil. Com a gente você tem a tranquilidade de receber uma obra de arte impecável. Bora garantir a sua? 🚀`
          },
          {
            type: 'fechamento',
            badge: '⚡ Fechamento Imediato & Oportunidade',
            subtitle: 'Oferece brinde ou condição especial para não perder a venda agora',
            text: `${greeting}\n\nTe entendo perfeitamente! Como quero muito que você tenha essa experiência com a nossa qualidade, consigo fazer o seguinte pra você fechar agora comigo:\n\n🔥 Consigo incluir sua peça no *lote de corte de hoje da fábrica* e te envio um *mimo especial surpresa* no mesmo pacote!\n\nSe eu emitir seu pedido agora, consigo despachar prioritário. O que acha? Posso confirmar seu endereço? 📦`
          }
        ]
      };

    case 'frete':
      return {
        title: 'Objeção de Frete Alto',
        approaches: [
          {
            type: 'empática',
            badge: '🤝 Conexão & Otimização do Pedido',
            subtitle: 'Sugere adicionar um segundo item para diluir o custo do frete',
            text: `${greeting}\n\nEntendo perfeitamente! As transportadoras às vezes pesam mesmo dependendo da região. 😕\n\n💡 *Uma dica de ouro que nossos clientes adoram:* como o frete é cobrado por volume de caixa, se você adicionar uma segunda peça (ou um presente para alguém querido), o frete praticamente *não sobe*! O custo de envio por peça cai pela metade.\n\nQuer dar uma olhadinha nos modelos mais pedidos para aproveitar a mesma caixinha? 😉`
          },
          {
            type: 'autoridade',
            badge: '📦 Seguro de Carga Integrado',
            subtitle: 'Explica que o frete inclui seguro total contra qualquer imprevisto',
            text: `${greeting}\n\nCompreendo! Vale destacar que o nosso frete não é apenas o envio simples: ele inclui o *Seguro de Carga Total da Transportadora* com embalagem industrial blindada.\n\nSe acontecer qualquer amassado ou atraso no caminho, você tem *reposição imediata sem pagar 1 centavo a mais* por isso. É a garantia de que seu investimento está 100% protegido até a sua porta! 🏠✨`
          },
          {
            type: 'fechamento',
            badge: '⚡ Cupom / Desconto no Frete',
            subtitle: 'Ajuda a abater parte do frete no valor do produto para fechar',
            text: `${greeting}\n\nNão quero que você fique sem a sua peça por conta do frete! 🤝\n\nFalei com a expedição e consigo te aplicar um *desconto especial de R$ 10,00 direto no produto* para ajudar a cobrir o seu frete, válido para fechamento hoje até as 17h.\n\nPosso gerar o link com o desconto aplicado agora? 🎯`
          }
        ]
      };

    case 'avaria':
      return {
        title: 'Objeção de Medo de Quebra no Transporte',
        approaches: [
          {
            type: 'autoridade',
            badge: '📦 Embalagem Blindada Industrial',
            subtitle: 'Elimina 100% do risco detalhando a proteção de embalagem',
            text: `${greeting}\n\nPode ficar 100% tranquilo(a) quanto a isso! Essa é a dúvida mais comum, e é por isso que desenvolvemos uma *embalagem industrial anti-impacto*:\n\n🛡️ A peça vai protegida com *película protetora no acrílico*, camadas de *plástico bolha triplo* e *cantoneiras rígidas* dentro de uma caixa de papelão reforçado de fábrica.\n\nE mais: caso qualquer acidente raro aconteça no transporte, nossa garantia é expressa — *nós fabricamos e enviamos outra peça novinha para você imediatamente*, sem burocracia. O risco é todo nosso! 🤝 Pode confiar!`
          },
          {
            type: 'empática',
            badge: '❤️ Clientes Satisfeitos em Todo Brasil',
            subtitle: 'Conforta o comprador com a prova social de milhares de envios intactos',
            text: `${greeting}\n\nSuper compreensível seu receio! Peças delicadas assustam mesmo, mas aqui despachamos centenas de encomendas todo santo dia para todos os estados do Brasil, do interior do RS até o AM, e chegam perfeitas! ✨\n\nInclusive a peça vai com uma película protetora que você remove em casa para revelar aquele brilho de espelho impecável. Vai ser uma surpresa linda quando você abrir a caixa! 🎁 Bora produzir a sua?`
          },
          {
            type: 'fechamento',
            badge: '⚡ Risco Zero Garantido',
            subtitle: 'Garante o envio com selo de proteção prioridade',
            text: `${greeting}\n\nSeu pedido é tratado com carinho VIP! 🌟 Eu mesmo vou colocar uma etiqueta de *FRÁGIL / ALTO CUIDADO* na sua caixa e acompanhar o código de rastreamento com você dia a dia até a entrega.\n\nVocê só tem a ganhar! Qual o nome completo para colocarmos na etiqueta de envio? 🚀`
          }
        ]
      };

    case 'prazo':
      return {
        title: 'Objeção de Prazo / Urgência para Presente',
        approaches: [
          {
            type: 'fechamento',
            badge: '⚡ Prioridade na Fila Laser de Hoje',
            subtitle: 'Promete encaixar na esteira rápida do dia',
            text: `${greeting}\n\nSe for presente, não podemos atrasar de jeito nenhum! ⏱️🎉\n\nNosso corte a laser é sob demanda super ágil. Se você aprovar seu pedido *nos próximos 30 minutos*, eu consigo encaixar a sua produção no lote da tarde de hoje e o pacote é liberado para a transportadora amanhã cedo!\n\nQual a sua cidade e CEP para eu calcular a modalidade de envio mais rápida? 🏎️💨`
          },
          {
            type: 'empática',
            badge: '🎁 Cartão Digital ou Vale-Presente de Respiro',
            subtitle: 'Oferece prévia digital para mostrar ao presenteado se for em cima da hora',
            text: `${greeting}\n\nPresente é coisa séria! Vamos fazer o máximo para chegar a tempo.\n\nE como garantia extra, assim que a peça for cortada, eu te envio uma *foto e vídeo em alta definição do seu pedido pronto* para você já mostrar para a pessoa caso a data bata em cima. Quem ganha fica encantado logo na foto! 🥰\n\nVamos adiantar agora para não perder nenhum minuto?`
          },
          {
            type: 'autoridade',
            badge: '🏭 Fabricação Direta Sem Intermediários',
            subtitle: 'Destaca que não depende de terceiros porque a fabricação é própria',
            text: `${greeting}\n\nA grande vantagem de comprar direto com a gente é que *nós somos os fabricantes*! Aqui não tem intermediário: a peça sai da máquina laser direto para a esteira de embalagem e coleta.\n\nPor isso nosso prazo é um dos mais rápidos do mercado. Me passa os dados que já reservo o material na máquina! ✂️🔥`
          }
        ]
      };

    case 'personalizado':
      return {
        title: 'Objeção de Personalização (Logo / Nome)',
        approaches: [
          {
            type: 'empática',
            badge: '🎨 Feito Sob Medida com Amor',
            subtitle: 'Explica o passo a passo simples sem complicação técnica',
            text: `${greeting}\n\nFazemos sim, fica simplesmente espetacular! 😍✨\n\nVocê pode escolher o nome, frase ou nos enviar o arquivo da sua logomarca. Nossa equipe ajusta no software de corte a laser com precisão milimétrica.\n\nPode me mandar o nome ou a foto da sua logo aqui pelo WhatsApp mesmo que eu já te explico como fica! 💬`
          },
          {
            type: 'autoridade',
            badge: '📐 Precisão Laser & Fidelidade de Cor',
            subtitle: 'Destaca opções de cores nobres (dourado, rosé, prata, cristal)',
            text: `${greeting}\n\nCom certeza! Trabalhamos com corte a laser computadorizado e acrílicos espelhados nobres (*Dourado, Rosé Gold, Prata, Preto Black Piano e Cristal*), além de MDF tratado.\n\nPodemos fazer letreiros, placas com QR Code Pix/Instagram, logos de lojas e escritórios com acabamento de alto padrão.\n\nQual é a ideia ou logotipo que você tem em mente? Me manda aqui para avaliarmos! 🌟`
          },
          {
            type: 'fechamento',
            badge: '⚡ Demonstração / Fila Rápida',
            subtitle: 'Chama para o envio da ideia para dar andamento',
            text: `${greeting}\n\nSim! Inclusive essa semana os personalizados com acrílico 3D estão sendo os mais elogiados pelos nossos clientes. 🔝\n\nMe envia agora o nome ou o logo que você deseja. Vou verificar com o nosso setor de corte se consigo fazer uma prévia rápida para você ver como vai ficar lindo! Bora? 🚀`
          }
        ]
      };

    case 'confianca':
    default:
      return {
        title: 'Objeção de Confiança & Garantia',
        approaches: [
          {
            type: 'autoridade',
            badge: '🛡️ Garantia de 90 Dias & Nota Fiscal',
            subtitle: 'Transmite segurança jurídica e solidez fabril',
            text: `${greeting}\n\nFaz muito bem em perguntar! Compras pela internet exigem atenção mesmo. 🔒\n\nNossa fábrica é uma empresa formalizada, emitimos *Nota Fiscal em todas as vendas* e oferecemos *Garantia Fabril de 90 dias* contra qualquer defeito de fabricação. Além disso, seu pagamento é processado em ambiente 100% seguro.\n\nVocê recebe o código de rastreio para acompanhar cada etapa até a entrega no seu endereço. Risco zero para você! 🤝`
          },
          {
            type: 'empática',
            badge: '⭐ Depoimentos & Avaliações Reais',
            subtitle: 'Utiliza prova social para gerar conforto imediato',
            text: `${greeting}\n\nTe entendo perfeitamente! Quando a gente compra pela primeira vez dá um friozinho na barriga mesmo. 😊\n\nMas pode ficar bem tranquilo(a)! Temos centenas de clientes satisfeitos em todo o Brasil que recebem suas peças com acabamento impecável e sempre voltam para comprar mais. O nosso compromisso é ver você feliz ao abrir a caixa! ✨\n\nPosso te mandar os detalhes para fecharmos seu pedido com total segurança?`
          },
          {
            type: 'fechamento',
            badge: '⚡ Acompanhamento Personalizado',
            subtitle: 'Oferece suporte humano direto do vendedor',
            text: `${greeting}\n\nEu pessoalmente vou acompanhar todo o seu pedido, desde a linha de produção até a entrega na sua porta. Você terá meu contato direto aqui no WhatsApp para qualquer dúvida a qualquer momento! 📱\n\nVamos juntos criar uma peça inesquecível para o seu espaço? Me avise para emitirmos seu pedido com carinho! 🚀`
          }
        ]
      };
  }
}
