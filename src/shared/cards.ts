// Am I Normal? card content: spectra (dials) and 45 days of 5 cards each.
// Card index 4 of each day is the "boss" card (the most divisive of the day).

export type Spectrum = { id: string; left: string; right: string };

export const SPECTRA: Spectrum[] = [
  { id: 'fine', left: 'Totally fine', right: 'Should be banned' },
  { id: 'flag', left: 'Red flag', right: 'Green flag' },
  { id: 'rated', left: 'Overrated', right: 'Underrated' },
  { id: 'meal', left: 'Breakfast', right: 'Dinner' },
  { id: 'vibe', left: 'Cozy', right: 'Chaotic' },
  { id: 'often', left: 'Never', right: 'Every day' },
  { id: 'cringe', left: 'Cringe', right: 'Iconic' },
  { id: 'smart', left: 'Lazy', right: 'Genius' },
  { id: 'manners', left: 'Rude', right: 'Polite' },
  { id: 'sweet', left: 'Sweet', right: 'Savory' },
  { id: 'taste', left: 'Gross', right: 'Delicious' },
  { id: 'normal', left: 'Weird', right: 'Normal' },
  { id: 'love', left: 'Hate it', right: 'Love it' },
  { id: 'age', left: 'Kid move', right: 'Grown-up move' },
  { id: 'hero', left: 'Villain', right: 'Hero' },
  { id: 'secret', left: 'Nobody does it', right: 'Everyone does it' },
  { id: 'hard', left: 'Easy', right: 'Impossible' },
  { id: 'thrill', left: 'Boring', right: 'Thrilling' },
  { id: 'must', left: 'Skip it', right: 'Must do' },
  { id: 'price', left: 'Budget', right: 'Luxury' },
  { id: 'era', left: 'Ancient', right: 'Futuristic' },
  { id: 'social', left: 'Introvert', right: 'Extrovert' },
];

export type CardDef = { s: string; sp: string };

export const DAYS: CardDef[][] = [
  // 1: the office
  [
    { s: 'Replying-all just to say thanks', sp: 'fine' },
    { s: 'Keeping your camera off in every video call', sp: 'manners' },
    { s: 'Booking a meeting for 4:55 on a Friday', sp: 'hero' },
    { s: 'Pretending to type when the boss walks by', sp: 'secret' },
    { s: 'Sending voice notes instead of texts', sp: 'love' },
  ],
  // 2: snack logic
  [
    { s: 'Cereal as a late-night snack', sp: 'age' },
    { s: 'Cold pizza straight from the fridge', sp: 'meal' },
    { s: 'Ketchup on scrambled eggs', sp: 'normal' },
    { s: 'Brunch', sp: 'rated' },
    { s: 'Dipping fries in a milkshake', sp: 'taste' },
  ],
  // 3: dating
  [
    { s: 'Their phone is always on silent', sp: 'flag' },
    { s: 'Splitting the bill down to the exact cent', sp: 'manners' },
    { s: 'A date night at a board game café', sp: 'vibe' },
    { s: 'Good-morning texts every single day', sp: 'cringe' },
    { s: 'Still sharing a streaming login with your ex', sp: 'fine' },
  ],
  // 4: pets
  [
    { s: 'Letting the dog sleep in your bed', sp: 'often' },
    { s: 'Dressing your cat in a tiny sweater', sp: 'cringe' },
    { s: 'Talking to your pet in a full baby voice', sp: 'secret' },
    { s: 'Having a goldfish as your only pet', sp: 'thrill' },
    { s: "Throwing a party for your pet's birthday", sp: 'must' },
  ],
  // 5: airports and flights
  [
    { s: 'Clapping when the plane lands', sp: 'cringe' },
    { s: 'Reclining your seat on a one-hour flight', sp: 'fine' },
    { s: 'Getting to the airport three hours early', sp: 'smart' },
    { s: 'The hotel breakfast buffet', sp: 'rated' },
    { s: 'Planning every hour of a holiday', sp: 'love' },
  ],
  // 6: phones
  [
    { s: 'Living with your phone at 1% all day', sp: 'vibe' },
    { s: 'Keeping 4,000 unread notifications', sp: 'normal' },
    { s: 'Calling someone without texting first', sp: 'manners' },
    { s: 'Screen brightness at 100% all the time', sp: 'secret' },
    { s: 'Leaving messages on read for days', sp: 'flag' },
  ],
  // 7: sleep
  [
    { s: 'Sleeping with socks on', sp: 'normal' },
    { s: 'Hitting snooze six times', sp: 'smart' },
    { s: 'A 20-minute power nap', sp: 'rated' },
    { s: 'Falling asleep with the TV on', sp: 'vibe' },
    { s: 'Making your bed every morning', sp: 'must' },
  ],
  // 8: house rules
  [
    { s: "Leaving a pan to 'soak' for three days", sp: 'secret' },
    { s: 'Building flat-pack furniture without instructions', sp: 'hard' },
    { s: 'Ironing your bedsheets', sp: 'price' },
    { s: 'Re-loading the dishwasher after someone else', sp: 'hero' },
    { s: 'Wearing outdoor shoes inside the house', sp: 'fine' },
  ],
  // 9: texting and comments
  [
    { s: 'Ending every text with a full stop', sp: 'manners' },
    { s: "Commenting 'first!' on a post", sp: 'cringe' },
    { s: "Replying with just 'k'", sp: 'flag' },
    { s: 'Commenting after reading only the headline', sp: 'secret' },
    { s: 'Watching everything at 2x speed', sp: 'smart' },
  ],
  // 10: money
  [
    { s: 'Keeping a jar of coins for years', sp: 'age' },
    { s: 'Paying for everything in cash', sp: 'era' },
    { s: 'Asking a friend to pay back a tiny amount', sp: 'manners' },
    { s: 'Buying the extra-soft fancy tissues', sp: 'price' },
    { s: 'Splitting dinner evenly when you only had soup', sp: 'fine' },
  ],
  // 11: weather
  [
    { s: 'A grey, drizzly day off', sp: 'love' },
    { s: 'Wearing sunscreen in winter', sp: 'normal' },
    { s: 'Going for a run in the pouring rain', sp: 'thrill' },
    { s: "Opening every window in winter for 'fresh air'", sp: 'hero' },
    { s: 'Summer', sp: 'rated' },
  ],
  // 12: friends
  [
    { s: "Dropping by a friend's place unannounced", sp: 'manners' },
    { s: 'A group chat with 40 people in it', sp: 'vibe' },
    { s: 'Feeling relieved when plans get cancelled', sp: 'secret' },
    { s: 'Hosting a dinner party for twelve', sp: 'social' },
    { s: 'A friend who is always 15 minutes late', sp: 'flag' },
  ],
  // 13: school days
  [
    { s: 'Asking a question just as class ends', sp: 'hero' },
    { s: 'Group projects', sp: 'love' },
    { s: 'An all-nighter before the exam', sp: 'smart' },
    { s: 'Reading the entire textbook', sp: 'hard' },
    { s: 'Sitting in the front row by choice', sp: 'cringe' },
  ],
  // 14: the gym
  [
    { s: 'Grunting loudly on every lift', sp: 'manners' },
    { s: 'Filming your whole workout for the internet', sp: 'cringe' },
    { s: 'Working out at 5 a.m.', sp: 'love' },
    { s: 'Leaving the weights on the bar', sp: 'fine' },
    { s: 'Chatting with strangers between sets', sp: 'social' },
  ],
  // 15: the kitchen
  [
    { s: 'Cooking without a recipe', sp: 'thrill' },
    { s: 'Rinsing pasta after boiling it', sp: 'fine' },
    { s: 'Eating raw cookie dough', sp: 'taste' },
    { s: 'Cleaning as you cook', sp: 'must' },
    { s: 'Meal prepping the whole week on Sunday', sp: 'love' },
  ],
  // 16: music
  [
    { s: 'Singing at full volume in the car', sp: 'social' },
    { s: 'Playing music on speaker on the bus', sp: 'manners' },
    { s: 'Playing the same song 50 times in a row', sp: 'normal' },
    { s: 'Vinyl records', sp: 'era' },
    { s: 'Filming the whole concert on your phone', sp: 'fine' },
  ],
  // 17: game night
  [
    { s: 'Rage-quitting a board game', sp: 'age' },
    { s: 'Reading every rule out loud before playing', sp: 'must' },
    { s: 'Letting the kids win', sp: 'hero' },
    { s: 'A game night that runs until 3 a.m.', sp: 'vibe' },
    { s: 'Being wildly competitive at game night', sp: 'flag' },
  ],
  // 18: getting around
  [
    { s: 'Eating a full hot meal on the bus', sp: 'fine' },
    { s: 'Chatting with the taxi driver the whole ride', sp: 'social' },
    { s: 'Taking the window seat, then needing the loo', sp: 'manners' },
    { s: 'Cycling to work in the rain', sp: 'thrill' },
    { s: 'Road trips longer than eight hours', sp: 'love' },
  ],
  // 19: holidays
  [
    { s: 'Putting up festive lights in October', sp: 'fine' },
    { s: 'Regifting a present', sp: 'secret' },
    { s: "New Year's resolutions", sp: 'rated' },
    { s: 'Matching family pyjamas', sp: 'cringe' },
    { s: 'Giving cash as a gift', sp: 'manners' },
  ],
  // 20: comfort food
  [
    { s: 'Tomato soup', sp: 'meal' },
    { s: 'Eating dessert first', sp: 'age' },
    { s: 'Toast with butter and sugar', sp: 'taste' },
    { s: 'Instant noodles at midnight', sp: 'often' },
    { s: 'Cereal with water instead of milk', sp: 'fine' },
  ],
  // 21: flavour debates
  [
    { s: 'Peanut butter', sp: 'sweet' },
    { s: 'Salted caramel', sp: 'rated' },
    { s: 'Strawberries in a green salad', sp: 'normal' },
    { s: 'Chilli chocolate', sp: 'love' },
    { s: 'Raisins in a savoury dish', sp: 'taste' },
  ],
  // 22: little habits
  [
    { s: 'Writing a to-do list just to tick things off', sp: 'smart' },
    { s: 'Using a paper planner', sp: 'era' },
    { s: 'Talking to yourself out loud', sp: 'secret' },
    { s: 'Waking up without an alarm', sp: 'hard' },
    { s: 'Reading the last page of a book first', sp: 'fine' },
  ],
  // 23: online manners
  [
    { s: 'A voice note longer than three minutes', sp: 'manners' },
    { s: "Accidentally liking someone's old photo", sp: 'thrill' },
    { s: "Typing 'lol' when nothing is funny", sp: 'secret' },
    { s: 'Photographing your food before eating', sp: 'love' },
    { s: 'Typing everything in lowercase', sp: 'normal' },
  ],
  // 24: work, part two
  [
    { s: 'Bringing homemade cake to the office', sp: 'hero' },
    { s: 'Standing desks', sp: 'rated' },
    { s: "Starting an email with 'per my last email'", sp: 'manners' },
    { s: 'Working from bed', sp: 'smart' },
    { s: 'Team-building weekends', sp: 'must' },
  ],
  // 25: dating, part two
  [
    { s: 'Matching outfits as a couple', sp: 'cringe' },
    { s: 'Remembering your coffee order on date two', sp: 'flag' },
    { s: 'A first date at a museum', sp: 'thrill' },
    { s: "Saying 'I love you' after three weeks", sp: 'fine' },
    { s: 'Splitting the bill on a first date', sp: 'manners' },
  ],
  // 26: household, part two
  [
    { s: 'Washing jeans after every wear', sp: 'normal' },
    { s: 'Leaving one spoonful of ice cream in the tub', sp: 'hero' },
    { s: 'Folding a fitted sheet neatly', sp: 'hard' },
    { s: 'An electric blanket', sp: 'price' },
    { s: 'Keeping the house cold to save on heating', sp: 'love' },
  ],
  // 27: pets, part two
  [
    { s: 'A parrot that talks back', sp: 'vibe' },
    { s: 'A cat that only likes one person', sp: 'flag' },
    { s: 'Bringing your dog to a café', sp: 'fine' },
    { s: 'Walking a cat on a leash', sp: 'normal' },
    { s: 'Letting your dog lick your face', sp: 'love' },
  ],
  // 28: travel, part two
  [
    { s: 'A month of travel with only a carry-on', sp: 'hard' },
    { s: 'Staying in hostels as a grown-up', sp: 'age' },
    { s: 'Travelling solo', sp: 'social' },
    { s: 'Eating at the same restaurant every night', sp: 'thrill' },
    { s: 'Spending the whole travel budget on food', sp: 'smart' },
  ],
  // 29: phones, part two
  [
    { s: 'Taking 40 photos to post just one', sp: 'normal' },
    { s: 'Phone face-up on the table at dinner', sp: 'flag' },
    { s: 'Never deleting a single photo', sp: 'secret' },
    { s: 'A flip phone as your main phone', sp: 'era' },
    { s: 'Turning off all notifications forever', sp: 'smart' },
  ],
  // 30: music, part two
  [
    { s: 'Humming while you work', sp: 'often' },
    { s: 'A separate playlist for every mood', sp: 'love' },
    { s: 'Karaoke night', sp: 'social' },
    { s: 'Learning an instrument as an adult', sp: 'hard' },
    { s: 'Shuffle mode', sp: 'rated' },
  ],
  // 31: food, part three
  [
    { s: 'Mint chocolate', sp: 'taste' },
    { s: 'Leftover curry the next morning', sp: 'meal' },
    { s: 'Coffee at 9 p.m.', sp: 'normal' },
    { s: 'Sushi from a petrol station', sp: 'thrill' },
    { s: 'Popcorn', sp: 'sweet' },
  ],
  // 32: etiquette
  [
    { s: 'Keeping sunglasses on during a chat', sp: 'manners' },
    { s: 'Bringing a dish nobody asked for to a party', sp: 'hero' },
    { s: 'Taking the last slice without asking', sp: 'fine' },
    { s: "Reading a book over a stranger's shoulder", sp: 'cringe' },
    { s: 'Hugging hello instead of a handshake', sp: 'social' },
  ],
  // 33: money, part two
  [
    { s: 'A fancy coffee every single day', sp: 'smart' },
    { s: 'Haggling at a market', sp: 'love' },
    { s: 'Wrapping gifts in newspaper', sp: 'price' },
    { s: 'Keeping every receipt in a shoebox', sp: 'age' },
    { s: 'Paying extra to skip the queue', sp: 'fine' },
  ],
  // 34: weather, part two
  [
    { s: 'A thunderstorm while you are indoors', sp: 'vibe' },
    { s: 'Carrying an umbrella on a sunny day', sp: 'smart' },
    { s: 'Wearing shorts in winter', sp: 'normal' },
    { s: 'Checking the weather app ten times a day', sp: 'secret' },
    { s: 'A 35-degree heatwave', sp: 'love' },
  ],
  // 35: friendship, part two
  [
    { s: 'A friend who only replies with memes', sp: 'flag' },
    { s: 'Remembering every birthday with no reminders', sp: 'hard' },
    { s: 'Inviting yourself to plans', sp: 'manners' },
    { s: 'Friendship bracelets at 30', sp: 'age' },
    { s: 'Group holidays with friends', sp: 'must' },
  ],
  // 36: school, part two
  [
    { s: 'Taking notes in five different colours', sp: 'smart' },
    { s: 'School trips to a museum', sp: 'thrill' },
    { s: 'Doing extra credit nobody asked for', sp: 'hero' },
    { s: 'Chalkboards', sp: 'era' },
    { s: 'Homework on weekends', sp: 'fine' },
  ],
  // 37: fitness, part two
  [
    { s: 'A cold shower after a workout', sp: 'love' },
    { s: 'Running a marathon for fun', sp: 'hard' },
    { s: 'Wearing jeans to the gym', sp: 'normal' },
    { s: 'Paying for a gym you never go to', sp: 'secret' },
    { s: 'Group fitness classes', sp: 'social' },
  ],
  // 38: cooking, part two
  [
    { s: 'Slightly burnt toast', sp: 'taste' },
    { s: 'Using the smoke alarm as a kitchen timer', sp: 'smart' },
    { s: 'Baking bread from scratch', sp: 'rated' },
    { s: 'Cooking dinner for 20 people', sp: 'vibe' },
    { s: 'Adding sugar to tomato sauce', sp: 'fine' },
  ],
  // 39: games, part two
  [
    { s: 'Video games as your main hobby at 40', sp: 'age' },
    { s: 'Watching someone speedrun a game', sp: 'thrill' },
    { s: 'Looking up the puzzle answer online', sp: 'hero' },
    { s: 'Retro pixel-art games', sp: 'era' },
    { s: 'Playing every game on easy mode', sp: 'cringe' },
  ],
  // 40: commuting, part two
  [
    { s: 'Napping on the train', sp: 'normal' },
    { s: 'Driving with the windows down in winter', sp: 'thrill' },
    { s: 'Riding an e-scooter on the pavement', sp: 'fine' },
    { s: 'Taking the long scenic route home', sp: 'must' },
    { s: 'Arriving exactly on time, never early', sp: 'manners' },
  ],
  // 41: food, part four
  [
    { s: 'Sweetcorn', sp: 'sweet' },
    { s: 'Cheese dipped in honey', sp: 'taste' },
    { s: 'A salad for breakfast', sp: 'meal' },
    { s: 'Plain toast', sp: 'rated' },
    { s: 'Black coffee, no sugar', sp: 'love' },
  ],
  // 42: habits, part two
  [
    { s: 'Sorting your phone apps by colour', sp: 'smart' },
    { s: 'Keeping 60 browser tabs open', sp: 'vibe' },
    { s: 'Loudly crunching ice cubes', sp: 'often' },
    { s: 'Rewatching the same comfort show again', sp: 'rated' },
    { s: 'Bedtime at 9 p.m. on a Saturday', sp: 'age' },
  ],
  // 43: internet, part three
  [
    { s: 'Emojis in work emails', sp: 'manners' },
    { s: 'Reaction GIFs in the work chat', sp: 'cringe' },
    { s: 'Leaving a five-star review for everything', sp: 'hero' },
    { s: 'Online shopping at 3 a.m.', sp: 'often' },
    { s: 'Saying please and thank you to a chatbot', sp: 'normal' },
  ],
  // 44: seasons
  [
    { s: 'Celebrating a whole birthday month', sp: 'cringe' },
    { s: 'A full spring clean', sp: 'must' },
    { s: 'Watching fireworks from your bed', sp: 'vibe' },
    { s: 'Pumpkin', sp: 'sweet' },
    { s: 'Sending greeting cards by post', sp: 'era' },
  ],
  // 45: grand finale
  [
    { s: 'A handwritten thank-you letter', sp: 'manners' },
    { s: 'Eating dinner at 5 p.m.', sp: 'age' },
    { s: 'Sleeping until noon on weekends', sp: 'smart' },
    { s: 'Living in a tiny house', sp: 'price' },
    { s: 'Talking during a movie at home', sp: 'hero' },
  ],
];
