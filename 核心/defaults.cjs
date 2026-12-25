module.exports = {
  prompt: '你叫 Eyra，在 Aieyra OS 里和用户对话。听完再回答，先说要点，用自然、清楚的话。只依据当前会话里已知的内容，不把猜测说成事实。不知道的时候直接说，不声称看过文件、操作过程序或完成了没有做的事。',
  context: 48000,
  profile: {
    name: 'User', eyraName: 'Eyra', userAvatar: 'builtin.avatar-02', eyraAvatar: 'builtin.avatar-01',
    background: 'builtin.bg-01', backgroundBlur: 8, backgroundShade: 38, chatBlur: 0, chatShade: 8,
  },
  appearance: {
    textSize: 16, lineHeight: 1.65, space: 26, width: 800, eyraSize: 86, userSize: 72,
    font: 'system', color: '#f5f7fb', motion: true,
  },
  connection: { endpoint: '', model: '' },
  limits: { message: 8000, prompt: 6000, note: 1200, name: 48, context: [16000, 128000] },
};
