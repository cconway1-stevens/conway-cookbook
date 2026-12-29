// Auditable display values from the shared calculator, not inferred from the label.
export type CalculationTrace = {
  scale:number; divisor:number; grams:number|null; sourceBasisGrams:number|null;
  sourceLabelServing:string|null; labelServings:number|null;
  nutrients:Record<string,{sourceLow:number|null;sourceHigh:number|null;retention:number|null;unit:string;status:string}>;
};
export type SodiumScenarioTrace={name:string;mg:number;knownMg:number;teaspoons:number;mgPerTeaspoon:number;divisor:number;source?:string};
