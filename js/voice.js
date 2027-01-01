/* Announcer lines, recorded once with ElevenLabs (voice: Ryan, eleven_v4) and kept in one file.
   lines: [start, length] in seconds. groups: which lines fit which moment, from calm to thrilled. */
const VOICE = {
  file: 'audio/announcer.mp3',
  lines: [[0.0, 0.873], [1.173, 0.949], [2.422, 0.939], [3.661, 0.865], [4.826, 1.014], [6.14, 0.949], [7.389, 1.125], [8.814, 1.14], [10.254, 1.151], [11.706, 1.358], [13.364, 1.144], [14.807, 1.348], [16.455, 1.821], [18.577, 1.405], [20.282, 0.98], [21.562, 1.337], [23.199, 2.206], [25.705, 1.942], [27.947, 1.354], [29.601, 3.189], [33.09, 2.678]],
  text: ['Great!', 'Nice one!', 'Well done!', 'Good thinking!', 'Amazing!', 'Brilliant!', 'What a move!', 'Fantastic!', 'Outstanding!', "You're on fire!", 'Incredible!', 'Unbelievable!', 'Absolutely amazing!', 'Level complete!', 'You did it!', 'Beautiful work!', 'Three stars! Perfect!', 'Absolutely fantastic!', 'A flawless path!', 'Incredible! You completed the whole world!', "A brand new world is open. Let's go!"],
  /* the word that pops up while he praises in play: a color of its own for each of lines 0-12 */
  colors: ['#2f9e44', '#1c8fd6', '#0a9b8e', '#7a52e0', '#e8358f', '#e06a00', '#c23ad0', '#e5322d', '#3b5bdb', '#f0480f', '#b3209a', '#0d7fa8', '#d6206a'],
  groups: {
    good: [0, 1, 3], great: [4, 5, 7], section: [6, 2, 5], wow: [9, 8, 11, 12, 10],
    done1: [13, 14, 0, 1, 2], done2: [15, 2, 14, 4, 5, 7, 13], done3: [16, 17, 18, 8, 10, 11, 12], world: [19], next: [20],
  },
};
