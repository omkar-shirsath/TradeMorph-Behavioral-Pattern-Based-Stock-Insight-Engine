

exports.checkBehavior = async (req, res) => {
  try {
    const payload = req.body;
    
    // Proxy the request to the FastAPI ML service running on port 8000
    // We use 127.0.0.1 for maximum compatibility with local services
    const response = await fetch('http://127.0.0.1:8000/predict', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("ML Service Error:", errorText);
      return res.status(response.status).json({ error: "ML Service returned an error." });
    }

    const finalResult = await response.json();
    console.log("AI Proxy Decision Received:", finalResult);
    res.json(finalResult);

  } catch (err) {
    console.error("AI Proxy Error:", err);
    res.status(500).json({ 
      error: "Could not connect to AI service. Ensure predict.py is running on port 8000.",
      details: err.message 
    });
  }
};

