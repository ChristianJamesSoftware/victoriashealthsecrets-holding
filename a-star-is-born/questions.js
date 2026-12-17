/* Discovery questions. Colours are question 1 and handled separately. */
window.VHS_COLOURS = [
  // Inner ring (6)
  [
    { name: "Cream", hex: "#F1E6D2" },
    { name: "Shell pink", hex: "#F0D8D0" },
    { name: "Lavender", hex: "#C9C0DB" },
    { name: "Seafoam", hex: "#BFD9CF" },
    { name: "Sage", hex: "#B7C4A8" },
    { name: "Sand", hex: "#E2CFB2" }
  ],
  // Middle ring (12)
  [
    { name: "Blush", hex: "#EBC9C0" },
    { name: "Peach", hex: "#EDBFA0" },
    { name: "Honey", hex: "#D9A95B" },
    { name: "Olive", hex: "#8E8C5A" },
    { name: "Moss", hex: "#7F8A62" },
    { name: "Teal mist", hex: "#9DBDBA" },
    { name: "Dusty blue", hex: "#9DB0C4" },
    { name: "Lilac", hex: "#D2C1D6" },
    { name: "Heather", hex: "#A898B0" },
    { name: "Mauve", hex: "#B595A6" },
    { name: "Dusty rose", hex: "#C9A0A0" },
    { name: "Ochre", hex: "#C99A4A" }
  ],
  // Outer ring (18)
  [
    { name: "Terracotta", hex: "#C27455" },
    { name: "Burnt orange", hex: "#C9773E" },
    { name: "Mustard", hex: "#CFA33E" },
    { name: "Wheat", hex: "#E3CC98" },
    { name: "Fern", hex: "#6E8B5E" },
    { name: "Eucalyptus", hex: "#9FB3A1" },
    { name: "Sea glass", hex: "#A6CFC4" },
    { name: "Teal", hex: "#4F7F7C" },
    { name: "Slate blue", hex: "#6F8296" },
    { name: "Mist grey", hex: "#C8CCCB" },
    { name: "Damson", hex: "#5E4A66" },
    { name: "Plum", hex: "#6F4A5E" },
    { name: "Berry", hex: "#8E4E5E" },
    { name: "Rosewood", hex: "#9E6B6B" },
    { name: "Clay", hex: "#B98A72" },
    { name: "Stone", hex: "#CBC2B3" },
    { name: "Cinnamon", hex: "#9C6447" },
    { name: "Rust", hex: "#A85A3C" }
  ]
];

window.VHS_QUESTIONS = [
  {
    id: "story",
    title: "Tell me a little about your story.",
    prompt: "What has your journey been so far, and what has led you here? Share as much or as little as feels right.",
    type: "text"
  },
  {
    id: "why_now",
    title: "Why does now feel like the right time?",
    prompt: "Was there a moment, a feeling or a change that made you think, yes, this is the time?",
    type: "text"
  },
  {
    id: "create",
    title: "What would you love to create?",
    prompt: "Imagine it a few years from now, going well. What does it look like, and what does it feel like to you?",
    type: "text"
  },
  {
    id: "beliefs",
    title: "What do you believe in, and what matters most to you in this work?",
    prompt: "The things you would never compromise on. Tap any words that ring true, or simply write your own.",
    type: "text",
    chips: ["Honesty", "Kindness", "Simplicity", "Nature", "Patience", "Balance", "Joy", "Curiosity", "Respect", "Generosity", "Courage", "Calm", "Community", "Freedom", "Care", "Integrity"]
  },
  {
    id: "who",
    title: "Who would you most like to help?",
    prompt: "Picture the people you would love to work with. Who are they, and what are their lives like?",
    type: "text"
  },
  {
    id: "struggles",
    title: "What do you sense those people are struggling with?",
    prompt: "What might be weighing on them, or getting in their way, when they first find you?",
    type: "text"
  },
  {
    id: "feel",
    title: "How would you like people to feel after time with you?",
    prompt: "Tap any words that feel right, add your own, or leave them all and write freely.",
    type: "text",
    chips: ["Calm", "Understood", "Lighter", "Hopeful", "Energised", "Cared for", "Confident", "Curious", "Grounded", "Inspired", "Safe", "Uplifted", "Seen", "Free", "Motivated", "At ease"]
  },
  {
    id: "different",
    title: "What makes your way of doing things different?",
    prompt: "Think about what you bring that is truly yours, your experience, your approach, or simply the way you are with people.",
    type: "text"
  },
  {
    id: "words_self",
    title: "Which three words describe you?",
    prompt: "The first three that come to mind are often the truest.",
    type: "three"
  },
  {
    id: "words_clients",
    title: "Which three words would you love clients to use about you?",
    prompt: "If someone were telling a friend about you, what would you hope they would say?",
    type: "three"
  },
  {
    id: "loves",
    title: "Which brands, places or things do you love?",
    prompt: "Anything at all: shops, places you have visited, books, interiors, nature, packaging, people. What is it about them that draws you in?",
    type: "text"
  },
  {
    id: "dislikes",
    title: "Is there anything you dislike, or would never want this to be?",
    prompt: "Styles, colours, words or feelings you would rather steer well clear of.",
    type: "text"
  },
  {
    id: "own_words",
    title: "In your own words, how would you describe what you do?",
    prompt: "No need for it to sound polished. Just how you would explain it to someone over a cup of tea.",
    type: "text"
  },
  {
    id: "anything_else",
    title: "Is there anything else you would like to share?",
    prompt: "Hopes, worries, ideas, little details. Anything that feels important to you.",
    type: "text"
  }
];
