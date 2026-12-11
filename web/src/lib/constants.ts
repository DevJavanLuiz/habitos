export const COLORS = ["#7c5cff", "#e8508a", "#f07a2a", "#c98a00", "#1fa971", "#0f9fb0", "#3b82f6", "#e5484d"];

export const EMOJIS = ["✅", "💧", "📚", "🏃", "🧘", "😴", "🥗", "💪", "🎸", "✍️", "🧹", "💊", "🚭", "🌞", "🧠", "🙏"];

export const AVATARS = ["🙂", "😎", "🤓", "🥳", "🦊", "🐼", "🐯", "🦁", "🐸", "🐙", "🦄", "🚀", "🌈", "🔥", "⚡", "🍀"];

// Textos das conquistas (o servidor devolve só os ids ao desbloquear).
export const ACHIEVEMENT_INFO: Record<string, { title: string; emoji: string }> = {
  first_check: { title: "Primeiro passo", emoji: "🌱" },
  streak_7: { title: "Semana de fogo", emoji: "🔥" },
  streak_30: { title: "Imparável", emoji: "🏆" },
  checks_100: { title: "Centenário", emoji: "💯" },
  perfect_week: { title: "Semana perfeita", emoji: "⭐" },
  in_group: { title: "Em boa companhia", emoji: "👥" },
};

export interface HabitTemplate {
  name: string;
  emoji: string;
  color: string;
}

// Modelos de 1 toque: criam o hábito direto, sem formulário.
export const TEMPLATES: HabitTemplate[] = [
  { name: "Beber água", emoji: "💧", color: "#3b82f6" },
  { name: "Ler", emoji: "📚", color: "#c98a00" },
  { name: "Exercício", emoji: "🏃", color: "#f07a2a" },
  { name: "Meditar", emoji: "🧘", color: "#7c5cff" },
  { name: "Dormir cedo", emoji: "😴", color: "#0f9fb0" },
  { name: "Comer bem", emoji: "🥗", color: "#1fa971" },
  { name: "Estudar", emoji: "🧠", color: "#e8508a" },
  { name: "Tomar remédio", emoji: "💊", color: "#e5484d" },
];
