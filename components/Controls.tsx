import React, { useState } from 'react';
import { GameState, RockType, DiagenesisType, Layer } from '../types';

interface ControlsProps {
  gameState: GameState;
  onUpdateState: (updates: Partial<GameState>) => void;
  onUpdateFootwall: (newLayers: Layer[]) => void;
  onUpdateHangingWall: (newLayers: Layer[]) => void;
  onRunTest: () => void;
  onReset: () => void;
  onAskAi: () => void;
}

export const Controls: React.FC<ControlsProps> = ({ 
  gameState, 
  onUpdateState, 
  onUpdateFootwall,
  onUpdateHangingWall,
  onRunTest,
  onReset,
  onAskAi
}) => {
  const [activeTab, setActiveTab] = useState<'footwall' | 'hangingwall'>('footwall');

  const moveLayer = (isFootwall: boolean, index: number, direction: 'up' | 'down') => {
    const layers = isFootwall ? [...gameState.footwallLayers] : [...gameState.hangingWallLayers];
    
    if (direction === 'up' && index > 0) {
      [layers[index - 1], layers[index]] = [layers[index], layers[index - 1]];
    } else if (direction === 'down' && index < layers.length - 1) {
      [layers[index + 1], layers[index]] = [layers[index], layers[index + 1]];
    }

    if (isFootwall) onUpdateFootwall(layers);
    else onUpdateHangingWall(layers);
  };

  const renderLayerList = (isFootwall: boolean) => {
    const layers = isFootwall ? gameState.footwallLayers : gameState.hangingWallLayers;
    return (
        <div className="space-y-2 bg-slate-900 p-3 rounded-md min-h-[200px]">
          {layers.map((layer, idx) => (
            <div key={layer.id} className="flex items-center justify-between bg-slate-800 p-2 rounded border border-slate-700">
              <span className={`text-sm font-medium ${
                layer.type === RockType.Sandstone ? 'text-yellow-400' :
                layer.type === RockType.Shale ? 'text-green-400' : 'text-slate-300'
              }`}>
                {layer.type}
              </span>
              <div className="flex gap-1">
                <button 
                  onClick={() => moveLayer(isFootwall, idx, 'up')}
                  disabled={idx === 0}
                  className="px-2 py-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-30 rounded text-xs"
                >
                  <i className="fa-solid fa-arrow-up"></i>
                </button>
                <button 
                  onClick={() => moveLayer(isFootwall, idx, 'down')}
                  disabled={idx === layers.length - 1}
                  className="px-2 py-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-30 rounded text-xs"
                >
                  <i className="fa-solid fa-arrow-down"></i>
                </button>
              </div>
            </div>
          ))}
        </div>
    );
  };

  return (
    <div className="bg-slate-800 p-6 rounded-lg shadow-lg flex flex-col gap-6 h-full border border-slate-700 overflow-y-auto max-h-[800px]">
      
      {/* Stratigraphy Control */}
      <section>
        <h3 className="text-lg font-bold text-slate-200 mb-3 border-b border-slate-600 pb-2 flex justify-between items-center">
           <span><i className="fa-solid fa-layer-group mr-2"></i> Stratigraphy</span>
        </h3>

        {/* Tabs */}
        <div className="flex mb-2 space-x-2">
            <button 
                onClick={() => setActiveTab('footwall')}
                className={`flex-1 py-1 px-2 rounded text-xs font-bold transition-colors ${activeTab === 'footwall' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}
            >
                Footwall (L)
            </button>
            <button 
                onClick={() => setActiveTab('hangingwall')}
                className={`flex-1 py-1 px-2 rounded text-xs font-bold transition-colors ${activeTab === 'hangingwall' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}
            >
                Hanging Wall (R)
            </button>
        </div>

        {activeTab === 'footwall' ? renderLayerList(true) : renderLayerList(false)}
      </section>

      {/* Fault Throw Control */}
      <section>
        <h3 className="text-lg font-bold text-slate-200 mb-3 border-b border-slate-600 pb-2">
           <i className="fa-solid fa-arrows-up-down mr-2"></i> Fault Throw
        </h3>
        <label className="block text-sm text-slate-300 mb-1">Vertical Displacement</label>
        <input 
          type="range" 
          min="-200" 
          max="200" 
          step="10"
          value={gameState.hangingWallOffset}
          onChange={(e) => onUpdateState({ hangingWallOffset: parseInt(e.target.value) })}
          className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
        />
        <div className="flex justify-between mt-1">
             <span className="text-xs text-slate-500">Reverse (Up)</span>
             <span className="text-xs text-blue-300 font-mono">{gameState.hangingWallOffset} units</span>
             <span className="text-xs text-slate-500">Normal (Down)</span>
        </div>
      </section>

      {/* Seal Properties */}
      <section>
        <h3 className="text-lg font-bold text-slate-200 mb-3 border-b border-slate-600 pb-2">
          <i className="fa-solid fa-flask mr-2"></i> Seal Properties
        </h3>
        
        <div className="mb-4">
          <div className="flex justify-between mb-1">
            <label className="text-sm text-slate-300">Shale Smear Factor (SSF)</label>
            <span className={`text-xs font-mono font-bold ${gameState.ssf >= 0.75 ? 'text-green-400' : gameState.ssf >= 0.15 ? 'text-yellow-400' : 'text-red-400'}`}>
              {gameState.ssf.toFixed(2)}
            </span>
          </div>
          <input 
            type="range" 
            min="0" 
            max="1" 
            step="0.05"
            value={gameState.ssf}
            onChange={(e) => onUpdateState({ ssf: parseFloat(e.target.value) })}
            className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-green-500"
          />
        </div>

        <div>
          <label className="block text-sm text-slate-300 mb-1">Diagenetic Process</label>
          <select 
            value={gameState.diagenesis}
            onChange={(e) => onUpdateState({ diagenesis: e.target.value as DiagenesisType })}
            className="w-full bg-slate-700 text-white border border-slate-600 rounded p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {Object.values(DiagenesisType).map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </section>

      {/* Logic Explanation Box */}
      <section className="bg-slate-900/50 p-3 rounded border border-slate-700 text-xs text-slate-400">
          <h4 className="font-bold text-slate-300 mb-1"><i className="fa-regular fa-circle-question"></i> How to Seal:</h4>
          <ul className="list-disc pl-4 space-y-1">
              <li>
                  <span className="text-yellow-200">Sand-on-Sand:</span> Requires SSF &gt; 0.75 OR Calcite/Clay Cement.
              </li>
              <li>
                  <span className="text-green-200">Sand-on-Shale:</span> Requires SSF &gt; 0.15 (Juxtaposition).
              </li>
              <li>
                  <span className="text-blue-200">Cement/Gouge:</span> Always Seals.
              </li>
          </ul>
      </section>

      {/* Actions */}
      <div className="mt-auto flex flex-col gap-3">
        {!gameState.result ? (
          <button 
            onClick={onRunTest}
            disabled={gameState.isRunning}
            className={`w-full py-4 rounded-lg font-bold text-lg shadow-lg transition-all transform hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2
              ${gameState.isRunning 
                ? 'bg-slate-600 cursor-not-allowed' 
                : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white'
              }`}
          >
             {gameState.isRunning ? (
               <><i className="fa-solid fa-spinner fa-spin"></i> Testing...</>
             ) : (
               <><i className="fa-solid fa-play"></i> RUN FLOW TEST</>
             )}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <div className={`p-4 rounded-lg border-l-4 ${gameState.result.success ? 'bg-green-900/30 border-green-500' : 'bg-red-900/30 border-red-500'}`}>
               <h4 className={`font-bold ${gameState.result.success ? 'text-green-400' : 'text-red-400'}`}>
                 {gameState.result.message}
               </h4>
               <p className="text-sm text-slate-300 mt-1">{gameState.result.reason}</p>
            </div>
            
            <div className="flex gap-2">
                <button 
                onClick={onReset}
                className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors"
                >
                <i className="fa-solid fa-rotate-left mr-2"></i> Reset
                </button>
                
                <button
                onClick={onAskAi}
                disabled={gameState.isLoadingAi || !!gameState.aiFeedback}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-900 text-white rounded-lg font-medium transition-colors"
                >
                  {gameState.isLoadingAi ? <i className="fa-solid fa-spinner fa-spin"></i> : <><i className="fa-solid fa-robot mr-2"></i> Ask Expert</>}
                </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};