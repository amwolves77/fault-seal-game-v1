import React, { useState, useCallback } from 'react';
import { GameState, RockType, DiagenesisType, Layer, SimulationResult } from './types';
import { CrossSection } from './components/CrossSection';
import { Controls } from './components/Controls';
import { generateGeologistReport } from './services/geminiService';

const INITIAL_LAYERS_FW: Layer[] = [
  { id: 'f1', type: RockType.Shale, height: 60 },
  { id: 'f2', type: RockType.Sandstone, height: 60 },
  { id: 'f3', type: RockType.Limestone, height: 60 },
  { id: 'f4', type: RockType.Shale, height: 60 },
];

const INITIAL_LAYERS_HW: Layer[] = [
  { id: 'h1', type: RockType.Shale, height: 60 },
  { id: 'h2', type: RockType.Sandstone, height: 60 },
  { id: 'h3', type: RockType.Limestone, height: 60 },
  { id: 'h4', type: RockType.Shale, height: 60 },
];

const INITIAL_STATE: GameState = {
  footwallLayers: INITIAL_LAYERS_FW,
  hangingWallLayers: INITIAL_LAYERS_HW,
  hangingWallOffset: 20, // Default small offset
  ssf: 0.1,
  diagenesis: DiagenesisType.None,
  isRunning: false,
  result: null,
  aiFeedback: null,
  isLoadingAi: false
};

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(INITIAL_STATE);

  const updateState = (updates: Partial<GameState>) => {
    setGameState(prev => ({ ...prev, ...updates }));
  };

  const updateFootwallLayers = (newLayers: Layer[]) => {
    setGameState(prev => ({ ...prev, footwallLayers: newLayers }));
  };

  const updateHangingWallLayers = (newLayers: Layer[]) => {
    setGameState(prev => ({ ...prev, hangingWallLayers: newLayers }));
  };

  const runSimulation = useCallback(() => {
    setGameState(prev => ({ ...prev, isRunning: true, result: null, aiFeedback: null }));

    setTimeout(() => {
      calculateResult();
    }, 2000); 
  }, [gameState]);

  const calculateResult = () => {
    const { footwallLayers, hangingWallLayers, hangingWallOffset, ssf, diagenesis } = gameState;
    
    // --- 1. Geometry Calculation ---
    // We calculate the Z-depth intervals at the FAULT PLANE TRACE.
    // Footwall is fixed at 0 offset relative to stratigraphy start.
    const fwDepths: { type: RockType, top: number, bottom: number }[] = [];
    let currentDepth = 0; 
    footwallLayers.forEach(l => {
      fwDepths.push({ type: l.type, top: currentDepth, bottom: currentDepth + l.height });
      currentDepth += l.height;
    });

    // Hanging wall is shifted down by 'hangingWallOffset' (Positive = Normal Fault / Down).
    const hwDepths: { type: RockType, top: number, bottom: number }[] = [];
    let hwStart = hangingWallOffset; 
    hangingWallLayers.forEach(l => {
      hwDepths.push({ type: l.type, top: hwStart, bottom: hwStart + l.height });
      hwStart += l.height;
    });

    // --- 2. Identify Source ---
    // We assume migration comes from the Deep Footwall (Left) moving Up-Dip (Right).
    // The trap is at the fault face in the Footwall Sandstone.
    const sourceLayerIndex = footwallLayers.findIndex(l => l.type === RockType.Sandstone);
    if (sourceLayerIndex === -1) {
       finishSimulation({
         success: false,
         message: "Configuration Error",
         reason: "No Sandstone reservoir in Footwall to hold hydrocarbons.",
         juxtaposition: "None"
       });
       return;
    }
    const sourceGeo = fwDepths[sourceLayerIndex];

    // --- 3. Analyze Juxtaposition ---
    let isSandOnSand = false;
    let juxtapositions: string[] = [];

    hwDepths.forEach(hw => {
      // Intersection of intervals [A, B] and [C, D]
      // Max(StartA, StartC) < Min(EndA, EndC)
      const overlapStart = Math.max(sourceGeo.top, hw.top);
      const overlapEnd = Math.min(sourceGeo.bottom, hw.bottom);
      
      if (overlapEnd > overlapStart) {
        if (hw.type === RockType.Sandstone) {
            isSandOnSand = true;
            juxtapositions.push("Sand-on-Sand");
        } else {
            juxtapositions.push(`Sand-on-${hw.type}`);
        }
      }
    });

    if (juxtapositions.length === 0) {
        // Source is completely offset against nothing (fault throw > total thickness)
        // Usually implies juxtaposed against basement or overburden not shown.
        // For game, we assume leak if open to unknown.
        finishSimulation({
            success: false,
            message: "Seal Failure",
            reason: "Reservoir throw exceeds hanging wall stratigraphy limit.",
            juxtaposition: "None"
        });
        return;
    }

    const uniqueJuxtapositions = Array.from(new Set(juxtapositions)).join(' & ');

    // --- 4. Evaluate Seal Logic ---
    let success = false;
    let reason = "";

    const hasStrongSmear = ssf >= 0.75; // strict high smear for sand-on-sand
    const hasModerateSmear = ssf >= 0.15; // basic smear for sand-on-shale
    const hasCementation = diagenesis === DiagenesisType.Calcite;
    const hasClayGouge = diagenesis === DiagenesisType.ClayGouge;

    // Rule 1: Diagenesis Overrides All
    if (hasClayGouge) {
        success = true;
        reason = "Success: Clay Gouge forms a continuous impermeable membrane.";
    } else if (hasCementation) {
        success = true;
        reason = "Success: Calcite Cementation completely occludes fault porosity.";
    } 
    // Rule 2: Sand-on-Sand (The most difficult to seal)
    else if (isSandOnSand) {
        if (hasStrongSmear) {
            success = true;
            reason = "Success: High Shale Smear Factor (>0.75) bridges the sand-on-sand window.";
        } else {
            success = false;
            reason = "Failure: Sand-on-Sand juxtaposition allows cross-fault leakage (insufficient smear).";
        }
    } 
    // Rule 3: Sand-on-Shale/Limestone (Juxtaposition Seal)
    else {
        // Even with juxtaposition, pure clean faults might leak due to capillary pressure issues
        // We require at least minimal smear or 'good contact'.
        if (hasModerateSmear) {
             success = true;
             reason = "Success: Reservoir sealed by juxtaposition against impermeable rock.";
        } else {
             success = false;
             reason = "Failure: Juxtaposition exists, but low smear factor (<0.15) suggests likely capillary leakage.";
        }
    }

    finishSimulation({
        success,
        message: success ? "TRAP SUCCESSFUL!" : "SEAL FAILURE!",
        reason,
        juxtaposition: uniqueJuxtapositions
    });
  };

  const finishSimulation = (result: SimulationResult) => {
    setGameState(prev => ({
        ...prev,
        isRunning: false,
        result
    }));
  };

  const handleAskAi = async () => {
      setGameState(prev => ({ ...prev, isLoadingAi: true }));
      const feedback = await generateGeologistReport(gameState);
      setGameState(prev => ({ ...prev, isLoadingAi: false, aiFeedback: feedback }));
  };

  const resetGame = () => {
    setGameState({
        ...gameState,
        isRunning: false,
        result: null,
        aiFeedback: null,
        hangingWallOffset: 20
    });
  };

  return (
    <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
      
      {/* Header */}
      <header className="w-full max-w-6xl mb-8 flex justify-between items-end border-b border-slate-700 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">
            Subsurface Constructor
          </h1>
          <h2 className="text-xl text-slate-400">Fault Seal Challenge</h2>
        </div>
        <div className="text-right hidden md:block">
            <p className="text-sm text-slate-500">Target: Create a sealed hydrocarbon trap.</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Visualization */}
        <div className="lg:col-span-2 space-y-4">
          <CrossSection gameState={gameState} />
          
          {/* AI Feedback Panel */}
          {gameState.aiFeedback && (
            <div className="bg-slate-800 border-l-4 border-indigo-500 p-6 rounded shadow-lg animate-fade-in">
              <h3 className="text-indigo-400 font-bold mb-2 flex items-center">
                <i className="fa-solid fa-graduation-cap mr-2"></i> Senior Geologist Report
              </h3>
              <p className="text-slate-300 leading-relaxed text-sm md:text-base">
                {gameState.aiFeedback}
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Controls */}
        <div className="lg:col-span-1">
          <Controls 
            gameState={gameState}
            onUpdateState={updateState}
            onUpdateFootwall={updateFootwallLayers}
            onUpdateHangingWall={updateHangingWallLayers}
            onRunTest={runSimulation}
            onReset={resetGame}
            onAskAi={handleAskAi}
          />
        </div>

      </main>

      {/* Footer */}
      <footer className="mt-12 text-slate-600 text-xs text-center">
        &copy; 2025 Subsurface Interactive. Built for Geologists.
      </footer>

    </div>
  );
};

export default App;