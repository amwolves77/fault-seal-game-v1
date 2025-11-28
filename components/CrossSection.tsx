import React, { useEffect, useRef } from 'react';
import { GameState, RockType } from '../types';

interface CrossSectionProps {
  gameState: GameState;
}

const LAYER_COLORS: Record<RockType, string> = {
  [RockType.Sandstone]: '#FCD34D', // yellow-300
  [RockType.Shale]: '#4ADE80',     // green-400
  [RockType.Limestone]: '#94A3B8'  // slate-400
};

export const CrossSection: React.FC<CrossSectionProps> = ({ gameState }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Constants for Geometry
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 500;
  const FAULT_CENTER_X = 400; // Pivot point X
  const FAULT_CENTER_Y = 250; // Pivot point Y
  const FAULT_DIP_DEG = 70;   // Dip from horizontal (90 is vertical)
  
  // NEGATIVE DIP: Up-dip is Left->Right. 
  // Visually: Bottom-Left to Top-Right.
  const LAYER_DIP_DEG = -15;  
  
  const LAYER_HEIGHT = 60; // Stratigraphic thickness
  // Starting Y at X=0. Since layers dip UP to right, we need to start "Lower" (higher Y value) 
  // on the left to ensure the middle of the screen is covered.
  const START_Y_FW = 200; 

  // Helper: Convert degrees to radians
  const rad = (deg: number) => deg * (Math.PI / 180);

  // Helper: Get Fault X for a given Y
  // Fault dips to the right (Top-Left to Bottom-Right)
  const getFaultX = (y: number) => {
    const theta = rad(FAULT_DIP_DEG);
    // x = cx + (y - cy) / tan(theta)
    // If Y > CY (bottom), X > CX. Correct for R-dipping normal fault.
    return FAULT_CENTER_X + (y - FAULT_CENTER_Y) / Math.tan(theta);
  };

  const drawPattern = (ctx: CanvasRenderingContext2D, type: RockType, x: number, y: number, w: number, h: number, rotation: number) => {
    ctx.save();
    // Move to starting point (top-left of the rect)
    ctx.translate(x, y);
    ctx.rotate(rotation);
    
    // Fill background
    ctx.fillStyle = LAYER_COLORS[type];
    ctx.fillRect(0, 0, w, h);
    
    // Pattern Overlay
    // We draw patterns in the local coordinate system of the rotated layer
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    
    if (type === RockType.Sandstone) {
      // Dots
      ctx.fillStyle = '#B45309';
      for (let i = 0; i < w; i += 15) {
        for (let j = 0; j < h; j += 15) {
           // Pseudo-random scattering
           if ((i+j)%5 === 0) {
             ctx.beginPath();
             ctx.arc(i, j, 1.5, 0, Math.PI * 2);
             ctx.fill();
           }
        }
      }
    } else if (type === RockType.Shale) {
      // Dashes (Parallel to bedding)
      ctx.beginPath();
      for (let j = 5; j < h; j += 10) {
        ctx.moveTo(0, j);
        ctx.lineTo(w, j);
      }
      ctx.stroke();
    } else if (type === RockType.Limestone) {
      // Brick/Block pattern
      ctx.beginPath();
      for (let j = 0; j < h; j += 20) {
         ctx.moveTo(0, j);
         ctx.lineTo(w, j);
         for(let i = 0; i < w; i+= 30) {
             const offset = (j/20)%2 * 15;
             if(i+offset < w) {
                ctx.moveTo(i+offset, j);
                ctx.lineTo(i+offset, j+20);
             }
         }
      }
      ctx.stroke();
    }
    
    // Layer Borders
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.strokeRect(0, 0, w, h);

    ctx.restore();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrame = 0;
    let startTime: number | null = null;

    const render = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;

      // CLEAR
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#1e293b'; // Background
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // --- GEOMETRY SETUP ---
      const layerRotation = rad(LAYER_DIP_DEG); 
      // Calculate Layer Length needed to cover screen (hypotenuse)
      const maxDim = Math.sqrt(CANVAS_WIDTH**2 + CANVAS_HEIGHT**2) + 200;

      // Define Fault Path for Clipping
      const faultXTop = getFaultX(0);
      const faultXBot = getFaultX(CANVAS_HEIGHT);
      
      // Footwall (Left Block)
      const footwallPath = new Path2D();
      footwallPath.moveTo(-100, 0);
      footwallPath.lineTo(faultXTop, 0);
      footwallPath.lineTo(faultXBot, CANVAS_HEIGHT);
      footwallPath.lineTo(-100, CANVAS_HEIGHT);
      footwallPath.closePath();

      // Hanging Wall (Right Block)
      const hangingwallPath = new Path2D();
      hangingwallPath.moveTo(faultXTop, 0);
      hangingwallPath.lineTo(CANVAS_WIDTH + 100, 0);
      hangingwallPath.lineTo(CANVAS_WIDTH + 100, CANVAS_HEIGHT);
      hangingwallPath.lineTo(faultXBot, CANVAS_HEIGHT);
      hangingwallPath.closePath();

      // --- DRAW FOOTWALL ---
      ctx.save();
      ctx.clip(footwallPath);
      
      // Draw layers
      gameState.footwallLayers.forEach((layer, idx) => {
          // Calculate Perpendicular start position
          // To draw stacked rotated rectangles properly, we just stack them in Y at X=0 (before rotation)
          // then rotate around (0, START_Y + offset).
          // But our drawPattern rotates around (x,y).
          
          const yOffset = START_Y_FW + (idx * LAYER_HEIGHT);
          
          // Note on Rotation:
          // We anchor at x=-100 to ensure we cover the left edge when dipping.
          // If angle is -15 deg, the right side is higher.
          // Drawing from x=-100, y=yOffset.
          drawPattern(ctx, layer.type, -100, yOffset, maxDim, LAYER_HEIGHT, layerRotation);
      });
      ctx.restore();

      // --- DRAW HANGING WALL ---
      ctx.save();
      ctx.clip(hangingwallPath);
      gameState.hangingWallLayers.forEach((layer, idx) => {
          // Hanging wall is shifted. 
          // Visual Offset: In a dip-slip fault, the HW moves down the fault plane.
          // For simplicity in this 2D view, we treat 'offset' as vertical shift.
          const yOffset = START_Y_FW + (idx * LAYER_HEIGHT) + gameState.hangingWallOffset;
          drawPattern(ctx, layer.type, -100, yOffset, maxDim, LAYER_HEIGHT, layerRotation);
      });
      ctx.restore();

      // --- DRAW FAULT LINE ---
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.shadowColor = 'black';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(faultXTop, 0);
      ctx.lineTo(faultXBot, CANVAS_HEIGHT);
      ctx.stroke();
      ctx.shadowBlur = 0; // Reset

      // --- SMEAR VISUALIZATION ---
      if (gameState.ssf > 0.1) {
          ctx.save();
          const smearWidth = 10 + (gameState.ssf * 25);
          ctx.globalAlpha = Math.min(gameState.ssf, 0.9);
          // Smear color blends shale green and mud dark
          ctx.fillStyle = '#15803d'; 
          
          // Draw polygon around fault
          const angle = Math.atan2(CANVAS_HEIGHT, faultXBot - faultXTop); // approx angle of line
          const dx = Math.cos(angle + Math.PI/2) * (smearWidth/2); 
          const dy = Math.sin(angle + Math.PI/2) * (smearWidth/2); 
          
          ctx.beginPath();
          ctx.moveTo(faultXTop - dx, 0 - dy);
          ctx.lineTo(faultXTop + dx, 0 + dy);
          ctx.lineTo(faultXBot + dx, CANVAS_HEIGHT + dy);
          ctx.lineTo(faultXBot - dx, CANVAS_HEIGHT - dy);
          ctx.fill();
          ctx.restore();
      }

      // --- DIAGENESIS VISUALIZATION ---
      if (gameState.diagenesis !== 'None') {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over'; 
          ctx.fillStyle = gameState.diagenesis.includes('Calcite') ? '#cbd5e1' : '#a8a29e'; // light slate vs warm gray
          
          // Draw Cement line
          const dx = 6; 
          ctx.beginPath();
          ctx.moveTo(faultXTop - dx, 0);
          ctx.lineTo(faultXTop + dx, 0);
          ctx.lineTo(faultXBot + dx, CANVAS_HEIGHT);
          ctx.lineTo(faultXBot - dx, CANVAS_HEIGHT);
          ctx.fill();
          
          // Add sparkle effect for Calcite
          if(gameState.diagenesis.includes('Calcite')) {
             ctx.fillStyle = 'white';
             const time = Date.now() / 500;
             for(let i=0; i<10; i++) {
                 const y = (i/10)*CANVAS_HEIGHT;
                 const x = getFaultX(y);
                 if ((i + Math.floor(time)) % 3 === 0) {
                     ctx.fillRect(x-2, y, 4, 4);
                 }
             }
          }
          ctx.restore();
      }

      // --- FLUID ANIMATION ---
      if (gameState.isRunning || gameState.result) {
          drawFluid(ctx, elapsed, maxDim, faultXTop, faultXBot, layerRotation);
          
          // Loop logic
          const duration = 2000;
          if (gameState.isRunning && elapsed < duration) {
              animationFrame = requestAnimationFrame(render);
          } else if (gameState.result) {
             // Static render of final state
             drawFluid(ctx, duration + 100, maxDim, faultXTop, faultXBot, layerRotation);
          }
      }
    };

    const drawFluid = (
        ctx: CanvasRenderingContext2D, 
        elapsed: number, 
        maxDim: number, 
        fXTop: number, 
        fXBot: number,
        rotation: number
    ) => {
        // Find Footwall Sandstone
        const sourceIdx = gameState.footwallLayers.findIndex(l => l.type === RockType.Sandstone);
        if (sourceIdx === -1) return;

        // Calculate geometry of the source reservoir
        // We start from the LEFT edge (x=0).
        // Y at x=0 is NOT START_Y_FW + idx*h, because that is at x=-100 (our draw anchor).
        // Let's project from the anchor (-100, yOffset) to X=0.
        // y_local = 0. x_local = 100. y_screen = y_anchor + x_local * sin(rot) + y_local * cos(rot)...
        // Simpler: center line equation.
        // Center Y Anchor = START_Y_FW + sourceIdx*H + H/2.
        // X Anchor = -100.
        // Slope = tan(rotation).
        // y - y1 = m(x - x1).
        
        const m = Math.tan(rotation); // negative slope (up-to-right)
        const yAnchor = START_Y_FW + (sourceIdx * LAYER_HEIGHT) + (LAYER_HEIGHT / 2);
        const xAnchor = -100;
        
        // yAtZero = yAnchor + m * (0 - xAnchor)
        const c = yAnchor - m * xAnchor; // intercept at x=0

        // Intersection Logic with Fault
        // Flow Line: y = mx + c
        // Fault Line: x = cx + (y - cy)/tan(fault_dip)
        // -> x = cx + (mx + c - cy)/tan(fault_dip)
        // -> x * tan(fault_dip) = cx * tan(fault_dip) + mx + c - cy
        // -> x (tan(fault_dip) - m) = cx*tan(fault_dip) + c - cy
        
        const faultTan = Math.tan(rad(FAULT_DIP_DEG));
        const numerator = FAULT_CENTER_X * faultTan + c - FAULT_CENTER_Y;
        const denominator = faultTan - m;
        
        const intersectX = numerator / denominator;
        const intersectY = m * intersectX + c;

        // Animation Progress
        const speed = 0.4; // px per ms
        const distance = elapsed * speed;
        
        // Flow Limit
        const flowLimitX = Math.min(distance, intersectX);
        const flowLimitY = m * flowLimitX + c;

        // --- Draw Main Flow (Blue) ---
        ctx.lineWidth = 25;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.7)'; // Blue fluid
        
        ctx.beginPath();
        ctx.moveTo(0, c);
        ctx.lineTo(flowLimitX, flowLimitY);
        ctx.stroke();
        
        // Add flow arrows/bubbles
        if (gameState.isRunning) {
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            const bubbleX = (Date.now() / 5) % intersectX;
            if (bubbleX < flowLimitX) {
                 const bubbleY = m * bubbleX + c;
                 ctx.beginPath();
                 ctx.arc(bubbleX, bubbleY, 5, 0, Math.PI*2);
                 ctx.fill();
            }
        }

        // --- Outcome: Accumulation or Leak ---
        if (distance > intersectX) {
             const leakDistance = distance - intersectX;
             
             if (gameState.result && !gameState.result.success) {
                 // LEAKAGE VISUALIZATION
                 // Fluid moves UP along the fault plane (escaping trap)
                 
                 // Vector up along fault:
                 // angle = FAULT_DIP_DEG (70). 
                 // dx = cos(rad(70-90?)) no.
                 // Vector from (faultXTop, 0) to (faultXBot, H).
                 // We want to go UP. So towards (faultXTop, 0).
                 
                 const leakTargetY = 0;
                 const leakTargetX = getFaultX(0);
                 
                 const dx = leakTargetX - intersectX;
                 const dy = leakTargetY - intersectY;
                 const len = Math.sqrt(dx*dx + dy*dy);
                 const unitX = dx/len;
                 const unitY = dy/len;
                 
                 const currentLeakLen = Math.min(leakDistance, len);
                 const leakEndX = intersectX + unitX * currentLeakLen;
                 const leakEndY = intersectY + unitY * currentLeakLen;

                 ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)'; // Red
                 ctx.beginPath();
                 ctx.moveTo(intersectX, intersectY);
                 ctx.lineTo(leakEndX, leakEndY);
                 ctx.stroke();

                 // Label
                 if (leakDistance > 100) {
                     ctx.fillStyle = "#ef4444";
                     ctx.font = "bold 16px sans-serif";
                     ctx.fillText("⚠ LEAKAGE", leakEndX + 20, leakEndY + 20);
                 }

             } else {
                 // TRAP VISUALIZATION
                 // Pool accumulates at the crest (intersection)
                 // Draw a growing blob
                 const radius = Math.min(40, 10 + leakDistance * 0.1);
                 
                 ctx.fillStyle = '#F59E0B'; // Oil Gold
                 ctx.beginPath();
                 ctx.ellipse(intersectX - radius/2, intersectY + radius/4, radius, radius*0.6, rotation, 0, Math.PI*2);
                 ctx.fill();
                 
                 ctx.fillStyle = "#F59E0B";
                 ctx.font = "bold 20px sans-serif";
                 ctx.shadowColor = 'black';
                 ctx.shadowBlur = 4;
                 ctx.fillText("TRAP SUCCESSFUL", intersectX - 100, intersectY - 40);
                 ctx.shadowBlur = 0;
             }
        }
    };

    animationFrame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrame);
  }, [gameState]);

  return (
    <div className="relative border-4 border-slate-700 rounded-lg overflow-hidden bg-slate-900 shadow-2xl">
      <canvas 
        ref={canvasRef} 
        width={800} 
        height={500} 
        className="w-full h-auto block"
      />
      {/* Overlay Compass/Scale */}
      <div className="absolute top-4 right-4 text-white/50 text-xs font-mono">
          <div>UP-DIP ↗</div>
          <div>Scale: 1:100</div>
      </div>
    </div>
  );
};