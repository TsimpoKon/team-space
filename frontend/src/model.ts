export const stages=['todo','progress','review','done'] as const;
export type Status=typeof stages[number];
export function completion(tasks:{status:Status}[]){return tasks.length?Math.round(tasks.filter(t=>t.status==='done').length/tasks.length*100):0;}
