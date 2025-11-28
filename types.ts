export enum RockType {
  Sandstone = 'Sandstone',
  Shale = 'Shale',
  Limestone = 'Limestone'
}

export enum DiagenesisType {
  None = 'None',
  Calcite = 'Calcite Cementation',
  Quartz = 'Quartz Cementation',
  ClayGouge = 'Clay Gouge'
}

export interface Layer {
  id: string;
  type: RockType;
  height: number; // thickness
}

export interface SimulationResult {
  success: boolean;
  message: string;
  reason: string;
  juxtaposition: string;
}

export interface GameState {
  footwallLayers: Layer[];    // Left side
  hangingWallLayers: Layer[]; // Right side
  hangingWallOffset: number;  // Vertical displacement
  ssf: number;                // Shale Smear Factor 0-1
  diagenesis: DiagenesisType;
  isRunning: boolean;
  result: SimulationResult | null;
  aiFeedback: string | null;
  isLoadingAi: boolean;
}