const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

exports.handler = async (event, context) => {
  // CORS
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
      },
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { image } = JSON.parse(event.body);
    
    if (!image) {
      return {
        statusCode: 400,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: '请提供图片' })
      };
    }

    // 调用 Gemini Vision API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                text: `分析这张食物图片，识别出所有食物。

请以 JSON 数组格式返回，每个食物包含：
- name: 食物名称（中文）
- calories: 卡路里（整数，单位千卡）
- protein: 蛋白质（数字，单位克）
- fat: 脂肪（数字，单位克）
- carbs: 碳水化合物（数字，单位克）
- portion: 份量描述（如"1碗"、"1份"）

示例格式：
[{"name":"米饭","calories":230,"protein":4.5,"fat":0.5,"carbs":50,"portion":"1碗"}]

只返回JSON数组，不要其他文字。`
              },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: image.replace(/^data:image\/\w+;base64,/, '')
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1024
          }
        })
      }
    );

    const data = await response.json();
    
    if (!response.ok) {
      console.error('Gemini API Error:', data);
      return {
        statusCode: 500,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ error: 'AI 识别失败，请重试' })
      };
    }

    // 解析返回的 JSON
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // 提取 JSON 数组
    let foods = [];
    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        foods = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.error('Parse error:', e, text);
    }

    if (foods.length === 0) {
      return {
        statusCode: 200,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ 
          foods: [],
          error: '未能识别食物，请拍照清晰后再试'
        })
      };
    }

    return {
      statusCode: 200,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ foods })
    };

  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: '服务器错误: ' + error.message })
    };
  }
};
