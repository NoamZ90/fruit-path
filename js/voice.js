/* Announcer lines, recorded once with ElevenLabs (voice: Ryan, eleven_v4) and kept in one file.
   lines: [start, length] in seconds. groups: which lines fit which moment, from calm to thrilled. */
const VOICE = {
  file: 'audio/announcer.mp3',
  lines: [[0, 0.959], [1.259, 1.159], [2.718, 1.119], [4.137, 0.979], [5.417, 1.199], [6.916, 1.019], [8.235, 1.269], [9.804, 1.289], [11.393, 1.379], [13.072, 1.459], [14.831, 1.299], [16.431, 1.499], [18.23, 2.079], [20.609, 1.549], [22.458, 1.119], [23.877, 1.319], [25.497, 2.209], [28.006, 2.149], [30.455, 1.499], [32.254, 3.229], [35.783, 2.819]],
  text: ['Great!', 'Nice one!', 'Well done!', 'Good thinking!', 'Amazing!', 'Brilliant!', 'What a move!', 'Fantastic!', 'Outstanding!', "You're on fire!", 'Incredible!', 'Unbelievable!', 'Absolutely amazing!', 'Level complete!', 'You did it!', 'Beautiful work!', 'Three stars! Perfect!', 'Absolutely fantastic!', 'A flawless path!', 'Incredible! You completed the whole world!', "A brand new world is open. Let's go!"],
  /* the word that pops up while he praises in play: a color of its own for each of lines 0-12 */
  colors: ['#2f9e44', '#1c8fd6', '#0a9b8e', '#7a52e0', '#e8358f', '#e06a00', '#c23ad0', '#e5322d', '#3b5bdb', '#f0480f', '#b3209a', '#0d7fa8', '#d6206a'],
  groups: {
    good: [0, 1, 3], great: [4, 5, 7], section: [6, 2, 5], wow: [9, 8, 11, 12, 10],
    done1: [13, 14], done2: [15, 2, 14], done3: [16, 17, 18], world: [19], next: [20],
  },
};
