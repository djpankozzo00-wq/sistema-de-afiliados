import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'

export const maxDuration = 60

type Credentials = { appId?: string; secretKey?: string; affiliateId?: string }

function sign(appId: string, secretKey: string, payload: string, timestamp: number) {
  return createHash('sha256').update(`${appId}${timestamp}${payload}${secretKey}`).digest('hex')
}

function struck(value: string) {
  return value.split('').map((character) => `${character}\u0336`).join('')
}

function caption(title: string, price: number, original: number, url: string) {
  const formattedPrice = price.toFixed(2).replace('.', ',')
  const productEmoji = /fone|áudio|headset|caixa de som/i.test(title) ? '🎧' : /tênis|sapato|sandália|chinelo/i.test(title) ? '👟' : /cozinha|panela|organizador|casa/i.test(title) ? '🏠' : /beleza|maquiagem|perfume|skincare/i.test(title) ? '✨' : /celular|eletrônico|smart|cabo|carregador/i.test(title) ? '📱' : '🛍️'
  const category = /fone|headset|áudio|caixa de som/i.test(title) ? 'áudio' : /celular|smartphone|smartwatch|eletrônico|carregador/i.test(title) ? 'tecnologia' : /cozinha|panela|organizador|casa|decoração/i.test(title) ? 'casa' : /beleza|maquiagem|perfume|skincare|cabelo/i.test(title) ? 'beleza' : /tênis|sapato|sandália|chinelo|bolsa|vestido|roupa/i.test(title) ? 'moda' : 'achadinho'
  const phraseParts: Record<string, [string[], string[], string[]]> = {
    áudio: [['O som de', 'A experiência com', 'Sua playlist pede', 'Para curtir melhor', 'Mais emoção com'], ['vai elevar', 'combina com', 'transforma', 'deixa ainda melhor', 'faz diferença em'], ['cada momento', 'seu dia', 'suas músicas', 'sua rotina', 'seu tempo livre']],
    tecnologia: [['A praticidade de', 'O upgrade de', 'Sua rotina ganha com', 'Mais facilidade usando', 'A inovação de'], ['vai transformar', 'combina com', 'simplifica', 'moderniza', 'melhora'], ['seu dia', 'sua rotina', 'seus momentos', 'seu trabalho', 'sua experiência']],
    casa: [['O charme de', 'A praticidade de', 'Sua casa merece', 'Para deixar tudo melhor com', 'Um toque especial de'], ['transforma', 'organiza', 'valoriza', 'renova', 'facilita'], ['seu espaço', 'sua rotina', 'seu cantinho', 'seu dia', 'sua casa']],
    beleza: [['Seu momento combina com', 'O cuidado com', 'Para realçar', 'Um mimo para', 'A beleza de'], ['valoriza', 'renova', 'completa', 'realça', 'transforma'], ['seu ritual', 'seu estilo', 'sua rotina', 'seu autocuidado', 'seu visual']],
    moda: [['Seu estilo pede', 'O conforto de', 'Para completar', 'Um toque de charme com', 'A versatilidade de'], ['valoriza', 'transforma', 'completa', 'renova', 'destaca'], ['seu look', 'seu visual', 'seu estilo', 'qualquer ocasião', 'sua rotina']],
    achadinho: [['Olha só', 'Vale conhecer', 'Um detalhe que muda', 'Para facilitar', 'Você vai gostar de'], ['combina com', 'melhora', 'transforma', 'completa', 'deixa melhor'], ['seu dia', 'sua rotina', 'seu espaço', 'seus momentos', 'sua experiência']],
  }
  const [starts, verbs, ends] = phraseParts[category]
  const phraseSeed = [...`${title}|${url}`].reduce((total, character) => (total * 31 + character.charCodeAt(0)) >>> 0, 7)
  const shortTitle = title.split(/,|\s+(?:com|para|de uso|ideal para| portátil|portátil)|\s+-\s+/i)[0].trim().replace(/\s+/g, ' ').split(' ').slice(0, 4).join(' ')
  const modifiers = ['de um jeito especial', 'sem complicação', 'com muito charme', 'para aproveitar mais', 'com aquele toque extra', 'do jeito que você gosta', 'em qualquer ocasião', 'com praticidade', 'para deixar tudo melhor', 'com estilo e personalidade']
  const shortPhrase = `${starts[phraseSeed % starts.length]} ${shortTitle.toLowerCase()} ${verbs[Math.floor(phraseSeed / starts.length) % verbs.length]} ${ends[Math.floor(phraseSeed / (starts.length * verbs.length)) % ends.length]} ${modifiers[Math.floor(phraseSeed / (starts.length * verbs.length * ends.length)) % modifiers.length]}!`
  const discount = original > price ? Math.round((1 - price / original) * 100) : 0
  const formattedOriginal = original.toFixed(2).replace('.', ',')
  return `🔥 OFERTA RELÂMPAGO 🔥

${productEmoji} ${title}

💰 Por apenas R$ ${formattedPrice}!
${discount > 0 ? `🏷️ De ${struck(`R$ ${formattedOriginal}`)} por R$ ${formattedPrice} — ${discount}% OFF\n` : ''}⭐ Achadinho com preço especial

🚀 Confira antes que acabe:
${url}`
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { credentials?: Credentials; refreshKey?: number; mode?: string; origin?: string; keyword?: string; limit?: number; manualSearch?: boolean; bulkSearch?: boolean; terms?: string[]; pages?: number }
    const credentials = body.credentials || {}
    const refreshKey = Number.isFinite(body.refreshKey) ? Math.max(0, Number(body.refreshKey)) : 0
    const mode = body.mode || 'all'
    const keyword = typeof body.keyword === 'string' ? body.keyword.trim().slice(0, 100) : ''
    const requestedLimit = Math.max(1, Number(body.limit) || 50)
    const page = body.manualSearch && keyword ? Math.max(1, refreshKey) : refreshKey + 1
    const sortType = mode === 'commission-high' || mode === 'commission-low' ? 5 : mode === 'best-selling' || mode === 'week' || mode === 'month' || body.bulkSearch ? 2 : 1
    // listType 0 (recomendados) é a opção mais compatível para a consulta base.
    // Busca geral manual usa listType 0 (recomendados), mais compatível com a API Shopee.
    // As buscas com palavra-chave e o fluxo em lote preservam o tipo atual.
    const listType = body.manualSearch && !keyword && !body.bulkSearch ? 0 : 2
    const secretKey = !credentials.secretKey || credentials.secretKey === 'process.env.API_KEY' ? process.env.API_KEY || '' : credentials.secretKey
    const appId = credentials.appId || '18336041241'
    const affiliateId = credentials.affiliateId || '18336041241'
    if (!appId || !secretKey || !affiliateId) {
      return NextResponse.json({ products: [], error: 'Configure App ID, Secret Key e Affiliate ID para ativar a busca ao vivo.' }, { status: 200 })
    }

    const endpoint = process.env.SHOPEE_AFFILIATE_API_URL || 'https://open-api.affiliate.shopee.com.br/graphql'
    const escapeGraphQL = (value: string) => value.replace(/\\\\/g, '\\\\\\\\').replace(/"/g, '\\\"').replace(/\n/g, ' ')
    const pageLimit = body.bulkSearch ? Math.min(50, Math.max(1, Number(body.limit) || 50)) : Math.min(50, requestedLimit)
    const pageCount = body.bulkSearch ? Math.min(3, Math.max(1, Number(body.pages) || 3)) : 1
    const terms = body.bulkSearch
      ? [...new Set((Array.isArray(body.terms) ? body.terms : ['eletrônicos', 'casa', 'promoção', 'achadinhos']).map((term) => String(term).trim()).filter(Boolean))]
      : [keyword]
    const allNodes: Array<{ itemId?: string | number; productName?: string; shopName?: string; shopType?: number[]; imageUrl?: string; priceMin?: number; priceMax?: number; priceDiscountRate?: number; ratingStar?: number; sales?: number; offerLink?: string; productLink?: string; commissionRate?: number }> = []
    const failedTerms: string[] = []
    for (const term of terms) {
      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        const escapedKeyword = escapeGraphQL(term)
        const query = `query { productOfferV2(keyword: "${escapedKeyword}", listType: ${listType}, sortType: ${sortType}, page: ${body.bulkSearch ? pageNumber : page}, limit: ${pageLimit}) { nodes { itemId productName shopName shopType imageUrl priceMin priceMax priceDiscountRate ratingStar sales offerLink productLink commissionRate } } }`
        const payload = JSON.stringify({ query })
        const timestamp = Math.floor(Date.now() / 1000)
        const requestHeaders = { 'Content-Type': 'application/json', 'Authorization': `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${sign(appId, secretKey, payload, timestamp)}` }
        let response: Response | null = null
        let data: { data?: { productOfferV2?: { nodes?: Array<{ itemId?: string | number; productName?: string; shopName?: string; shopType?: number[]; imageUrl?: string; priceMin?: number; priceMax?: number; priceDiscountRate?: number; ratingStar?: number; sales?: number; offerLink?: string; productLink?: string; commissionRate?: number }> } }; errors?: Array<{ message?: string; extensions?: { code?: string | number; message?: string } }> } = {}
        let lastError = ''
        // A Shopee pode responder temporariamente com error [10000]: System Error.
        // Refaz uma vez a mesma consulta antes de devolver a falha ao painel.
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            response = await fetch(endpoint, { method: 'POST', headers: requestHeaders, body: payload, cache: 'no-store' })
            const rawBody = await response.text()
            try { data = JSON.parse(rawBody) as typeof data } catch {
              lastError = `Resposta não JSON da Shopee (HTTP ${response.status}): ${rawBody.slice(0, 180)}`
              if (attempt === 2) return NextResponse.json({ products: [], error: 'A Shopee retornou uma resposta inválida em três tentativas. Verifique a disponibilidade da API e tente novamente.' }, { status: 502 })
              await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 1200 : 2400))
              continue
            }
            lastError = data.errors?.[0] ? [data.errors[0].message, data.errors[0].extensions?.message, data.errors[0].extensions?.code ? `código ${data.errors[0].extensions.code}` : ''].filter(Boolean).join(' — ') : ''
            const temporarySystemError = /error\s*\[?10000\]?|system error/i.test(lastError)
            if (response.ok && !data.errors) break
            if (!temporarySystemError || attempt === 2) {
              if (body.bulkSearch && temporarySystemError) {
                lastError = `erro 10000: ${lastError || 'System Error'}`
                break
              }
              return NextResponse.json({ products: [], error: temporarySystemError
                ? `A Shopee retornou erro 10000. Detalhes recebidos: ${lastError || 'sem mensagem adicional'} (HTTP ${response.status}). A consulta foi repetida 3 vezes sem sucesso.`
                : `Falha na consulta Shopee: ${lastError || 'sem mensagem de erro'} (HTTP ${response.status}).` }, { status: 502 })
            }
          } catch (error) {
            lastError = error instanceof Error ? error.message : 'Falha de conexão com a Shopee.'
            if (attempt === 2) return NextResponse.json({ products: [], error: 'Não foi possível conectar à API da Shopee após três tentativas. Tente novamente em instantes.' }, { status: 502 })
          }
          await new Promise((resolve) => setTimeout(resolve, 900))
        }
        if (!response?.ok || data.errors) {
          if (body.bulkSearch && /error\s*\[?10000\]?|system error/i.test(lastError)) {
            failedTerms.push(term)
            break
          }
          return NextResponse.json({ products: [], error: lastError || 'A Shopee não concluiu a consulta. Tente novamente.' }, { status: 502 })
        }
        const nodes = data.data?.productOfferV2?.nodes || []
        // Uma página vazia encerra a paginação deste termo, evitando loops.
        if (nodes.length === 0) break
        allNodes.push(...nodes)
        if (body.bulkSearch && (pageNumber < pageCount || term !== terms[terms.length - 1])) {
          await new Promise((resolve) => setTimeout(resolve, 1100))
        }
      }
    }
    const nodes = [...new Map(allNodes.map((item, index) => [String(item.itemId || `${item.productName || 'offer'}-${index}`), item])).values()]
    const products = nodes.map((item, index) => {
      const dealPrice = Number(item.priceMin || 0)
      const discountRate = Number(item.priceDiscountRate || 0)
      const originalPrice = discountRate > 0 && discountRate < 100 ? dealPrice / (1 - discountRate / 100) : Number(item.priceMax || dealPrice || 0)
      const affiliateUrl = item.offerLink || item.productLink || `https://shope.ee/${affiliateId}/${item.itemId || index}`
      return { id: String(item.itemId || `offer-${index}`), title: item.productName || 'Oferta Shopee', shopName: item.shopName || '', shopType: item.shopType || [], imageUrl: item.imageUrl || '', originalPrice, dealPrice, rating: Number(item.ratingStar || 0), commissionRate: Number(item.commissionRate || 0), stock: Number(item.sales || 0), affiliateUrl, caption: caption(item.productName || 'Oferta Shopee', dealPrice, originalPrice, affiliateUrl) }
    }).filter((item) => item.dealPrice > 0).filter((item) => {
      const origin = body.bulkSearch ? 'national-priority' : (body.origin || 'all')
      if (origin === 'all') return true
      const combined = item.title + ' ' + (item.shopName || '')
      const internationalClues = /importad[oa]s?|internacional|envio internacional|china|jap[aã]o|japan|eua|estados unidos|global version|overseas|cross.?border|海外|vers[aã]o global/i.test(combined)
      const nationalClues = /brasil|brasileir[oa]|nacional|oficial brasil|loja oficial|envio nacional|estoque nacional|s[aã]o paulo|santa catarina|minas gerais|rio de janeiro|paran[aá]|bahia|\bbr\b|\bbrasil\b/i.test(combined)
      // Para a busca em lote, exclui sinais explícitos de importação e prioriza itens com sinais brasileiros.
      if (origin === 'international') return internationalClues && !nationalClues
      if (origin === 'national') return nationalClues && !internationalClues
      if (origin === 'national-priority') return !internationalClues
      return true
    }).sort((a, b) => {
      if (body.bulkSearch) {
        const nationalScore = (item: typeof a) => /brasil|brasileir[oa]|nacional|oficial brasil|loja oficial|envio nacional|estoque nacional|s[aã]o paulo|santa catarina|minas gerais|rio de janeiro|paran[aá]|bahia|\bbr\b|\bbrasil\b/i.test(item.title + ' ' + (item.shopName || '')) ? 1 : 0
        return nationalScore(b) - nationalScore(a) || b.stock - a.stock
      }
      if (body.origin !== 'national') return 0
      return b.stock - a.stock
    })
    return NextResponse.json({ products, warnings: failedTerms.length ? failedTerms.map((term) => `A categoria “${term}” não respondeu nesta tentativa.`) : [], refreshedAt: new Date().toISOString() })
  } catch (error) {
    return NextResponse.json({ products: [], error: error instanceof Error ? error.message : 'Falha inesperada ao consultar a Shopee.' }, { status: 500 })
  }
}

export async function GET() { return NextResponse.json({ ok: true, service: 'shopee-live-deals' }) }
