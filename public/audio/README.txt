ELVORA host voice files
=======================
The host speaks one line per phase. For each phase the site first tries to play an MP3 from this folder.
If the file does not exist, it falls back to the visitor's browser voice (Web Speech API, prefers an en-IN voice).
NO recorded voice files are included in this project yet — add yours with EXACTLY these names:

  story.mp3         "Vanakkam! Welcome to ELVORA! Get ready for two days filled with Haldi, happiness and unforgettable memories!"
  resort.mp3        "Welcome to Wild Woods Resort, Anaikatti! Surrounded by greenery, it is the perfect place for our Haldi celebration!"
  activities.mp3    "Ready for some fun? Enjoy water gun games, music, dance and exciting resort activities!"
  registration.mp3  "Your celebration starts here! Grab your ticket for rupees one thousand four hundred and ninety-nine per person!"
  location.mp3      "Get ready to celebrate with us! Check out our venue details and directions."
  dress.mp3         "Bring your traditional style! Men, wear your kurta and veshti. Women, get ready in your beautiful lehanga!"
  info.mp3          "See you on December 19 and 20, from 9 AM to 4 PM!"

Tips: friendly, energetic Indian-English male host voice, mono, 44.1 kHz, ~64-96 kbps, each clip under ~10 seconds.
To change the wording, edit the `script` text of each phase in src/App.tsx (and re-record the matching file).
