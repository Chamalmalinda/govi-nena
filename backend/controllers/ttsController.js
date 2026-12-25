const axios = require('axios');

function splitText(text, maxLen = 180) {
  const words = text.split(' ');
  const chunks = [];
  let currentChunk = '';

  for (const word of words) {
    if ((currentChunk + ' ' + word).length > maxLen) {
      if (currentChunk) chunks.push(currentChunk.trim());
      currentChunk = word;
    } else {
      currentChunk = currentChunk ? currentChunk + ' ' + word : word;
    }
  }
  if (currentChunk) chunks.push(currentChunk.trim());
  return chunks;
}


exports.streamTTS = async (req, res) => {
  const { text, lang } = req.query;
  const targetLang = lang || 'si';

  if (typeof text !== 'string' || !text.trim() || text.length>1800 || !['si','en'].includes(targetLang)) {
    return res.status(400).send('Missing text parameter');
  }

  try {
    const chunks = splitText(text, 180);
    const buffers = [];

    if(chunks.length>12) return res.sendStatus(413);
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${targetLang}&client=tw-ob`;

      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36'
        },
        timeout:4000,maxContentLength:1000000,responseType: 'arraybuffer'
      });

      if (response.status === 200) {
        buffers.push(Buffer.from(response.data));
      } else {
        return res.sendStatus(502);
      }
    }

    if (buffers.length === 0) {
      return res.status(500).send('Failed to generate audio content');
    }

    const finalBuffer = Buffer.concat(buffers);

    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': finalBuffer.length.toString()
    });

    res.send(finalBuffer);

  } catch (err) {
    console.error('Server-side TTS error:', err.message);
    res.status(500).send('Internal Server Error');
  }
};
