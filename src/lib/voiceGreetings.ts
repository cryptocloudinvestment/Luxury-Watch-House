const FEMININE_VOICE_NAME =
  /\b(female|samantha|victoria|karen|moira|tessa|serena|ava|allison|susan|zira|jenny|aria|joanna)\b/i;

export function selectPreferredEnglishVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | undefined {
  const englishVoices = voices.filter((voice) => /^en(?:-|_)/i.test(voice.lang));

  return (
    englishVoices.find((voice) => FEMININE_VOICE_NAME.test(voice.name)) ||
    englishVoices.find((voice) => /^en-NG(?:-|$)/i.test(voice.lang)) ||
    englishVoices.find((voice) => /^en-GB(?:-|$)/i.test(voice.lang)) ||
    englishVoices[0]
  );
}
