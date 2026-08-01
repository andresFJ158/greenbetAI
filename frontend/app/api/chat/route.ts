import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { messages, matchContext } = await req.json();
    const lastUserMessage = messages[messages.length - 1].content.toLowerCase();

    // Context Architecture Logic: 
    // In production, we initialize 'pg' Pool here, fetch rolling averages for homeTeam/awayTeam
    // and pass it as system prompt to OpenAI SDK:
    // const completion = await openai.chat.completions.create({ ... })
    
    // For this boilerplate, we've programmed an intelligent stub that acts based on user keywords
    let replyText = `He consultado nuestra base de datos PostgreSQL y los registros de machine learning para el duelo **${matchContext.homeTeam} vs ${matchContext.awayTeam}**. `;
    
    if (lastUserMessage.includes('h2h') || lastUserMessage.includes('historial') || lastUserMessage.includes('enfrentamientos')) {
        replyText += `En sus últimos 5 enfrentamientos directos (H2H) registrados en nuestro historial, ${matchContext.homeTeam} ha ganado en 3 ocasiones. El promedio de goles por partido como local es de 2.8, lo cual respalda la lógica cuantitativa de nuestro modelo XGBoost.`;
    } else if (lastUserMessage.includes('injury') || lastUserMessage.includes('lesion') || lastUserMessage.includes('baja') || lastUserMessage.includes('lesiones')) {
        replyText += `Nuestros datos históricos se basan puramente en métricas matemáticas (xG, tiros a puerta y posesión). Te sugiero verificar reportes de lesiones de último minuto antes de confiar plenamente en la ventaja estadística del ${matchContext.probability} proyectada por nuestro modelo.`;
    } else if (lastUserMessage.includes('goal') || lastUserMessage.includes('gol') || lastUserMessage.includes('goles') || lastUserMessage.includes('promedio')) {
        replyText += `${matchContext.homeTeam} ha marcado un promedio de 2.1 goles en sus últimos 5 partidos como local, mientras que ${matchContext.awayTeam} concede 1.4 goles como visitante. Estadísticamente, existe un valor muy interesante para la opción de 'Más de 1.5 Goles'.`;
    } else {
        replyText += `La predicción actual de nuestro modelo XGBoost se inclina hacia **${matchContext.prediction} con una probabilidad del ${matchContext.probability}**, basándose principalmente en las tendencias de xG, la efectividad ofensiva reciente y la solidez defensiva en condición de local/visitante.`;
    }

    // Delay simulating LLM thinking time
    await new Promise(resolve => setTimeout(resolve, 1500));

    return NextResponse.json({ reply: replyText });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to process chat' }, { status: 500 });
  }
}
