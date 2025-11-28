import { GoogleGenAI } from "@google/genai";
import { GameState, RockType } from '../types';

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API_KEY not found in environment variables.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateGeologistReport = async (gameState: GameState): Promise<string> => {
  const ai = getAiClient();
  if (!ai) return "AI services unavailable. Please configure your API key.";

  // Using footwallLayers as the reference stratigraphy
  const stratigraphy = gameState.footwallLayers.map(l => l.type).join(', ');
  const throwAmount = gameState.hangingWallOffset.toFixed(1);
  const outcome = gameState.result?.success ? "TRAP SUCCESSFUL" : "SEAL FAILURE";
  
  const prompt = `
    Act as a senior petroleum geologist teaching a junior wellsite geologist. 
    Analyze the following Fault Seal Analysis simulation result:

    **Configuration:**
    - Stratigraphy (Top to Bottom): ${stratigraphy}
    - Fault Throw (Displacement): ${throwAmount} units
    - Shale Smear Factor (SSF): ${gameState.ssf.toFixed(2)}
    - Diagenesis/Seal Type: ${gameState.diagenesis}
    
    **Simulation Outcome:** ${outcome}
    **Primary Technical Reason:** ${gameState.result?.reason}
    **Juxtaposition:** ${gameState.result?.juxtaposition}

    **Task:**
    Provide a concise, scientific, yet encouraging explanation of why this configuration resulted in ${outcome.toLowerCase()}. 
    Explain the mechanics of the seal (or lack thereof), referencing concepts like juxtaposition, capillary entry pressure, or fault gouge ratio where relevant.
    Keep it under 100 words.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "No analysis generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Unable to retrieve geological analysis at this time.";
  }
};