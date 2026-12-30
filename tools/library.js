// Browser edition. The build inserts only public reading cards.
(() => {
  const cards = /*READINGS*/[];
  const aliases = [
    [/नींद|सोना|ঘুম/, "sleep"], [/तनाव|চাপ/, "stress"],
    [/शराब|मदिरा|মদ/, "alcohol"], [/चिंता|উদ্বেগ/, "anxiety"],
    [/तंबाकू|धूम्रपान|सिगरेट|ধূমপান|সিগারেট/, "smoking"],
    [/परिवार|পরিবার/, "family"], [/अकेल|একা/, "lonely"],
    [/लत|নেশা/, "addiction"], [/व्यायाम|ব্যায়াম/, "exercise"],
    [/तलब|ইচ্ছে/, "craving"],
  ];
  function lookup(text, language) {
    const words = new Set(text.toLowerCase().match(/[a-z]+/g));
    for (const [pattern, term] of aliases) if (pattern.test(text)) words.add(term);
    return cards.map(card => {
      const score = card.terms.split(" ").reduce((sum, term) =>
        sum + (words.has(term) ? term.length : 0), 0);
      return { ...card, score, summary: card[language] };
    }).filter(c => c.score).sort((a,b) => b.score - a.score).slice(0,3);
  }
  window.harborLibrary = (path, data) => {
    if (path === "guest/status") return { library: true, available: false };
    const { language, query, message, history } = data;
    const local = (en, hi, bn) => ({en, hi, bn})[language];
    const none = local("No match. Try sleep, stress or support.",
      "कोई मेल नहीं मिला। नींद या तनाव खोजें।", "মিল নেই। ঘুম বা চাপ লিখে দেখুন।");
    let results = lookup(query ?? message, language);
    if (path === "resources/search")
      return { results, message: results.length ? "On-device keyword search" : none };
    if (!results.length && /^(more|tell me more|what else|और|আর)[?!. ]*$/i.test(message)) {
      const previous = history.filter(t => t.role === "user").reverse();
      for (const turn of previous) {
        results = lookup(turn.content, language);
        if (results.length) break;
      }
      if (results.length > 1) results.shift();
    }
    return {mode:"library", citations:results, response:results.length ?
      local("Here’s a reading to consider. What fits your situation?",
        "क्या इस जानकारी में कुछ आपके काम आ सकता है?", "এই লেখার কোন অংশ আপনার কাজে লাগতে পারে?") : none};
  };
})();
