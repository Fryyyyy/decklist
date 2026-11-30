// Try to gracefully parse as many decks as possible
// Parsing data is like the worst
function parseDecklist() {
    deckmain = $('#deckmain').val();
    deckside = $('#deckside').val();

    // Let's store the lists in a tidy little array
    maindeck = [];
    sideboard = [];

    // And let's store their counts for future reference
    maindeck_count = 0;
    sideboard_count = 0;

    // Track unrecognized cards and lines that can't be parsed.
    // (encoded to prevent XSS)
    unrecognized = {};
    unparseable = [];
    goodcards = [];
    // Stop processing the function if there's no main deck
    if (deckmain == '') { return (null, null); }

    // Split main deck and sideboard by newlines
    deckmain = deckmain.split('\n');
    deckside = deckside.split('\n');

    var mtgoRE     = /^(\d+)x*\s(.+)/; // MTGO deck format (4 Brainstorm) also TCG (4x Brainstorm)
    var mtgosbRE   = /^SB:\s+(\d+)*\s*(.+)/; // Sideboard lines begin with SB:
    var mwsRE      = /^\s*(\d+)\s+\[.*\]\s+(.+)/; // MWS, what an ugly format
    var mwssbRE    = /^SB:\s*(\d+)\s+\[.*\]\s(.+)/; // MWS, what an ugly format
    var tosbRE     = /^Side ?(b|B)oard|SIDEBOARD:?/; // Tappedout looks like MTGO, except sideboard begins with Sideboard:  Salvation, same, but no colon
    var moxfieldRE = /^(\d+) (.*)? \(\w+\) (\S+-?)+( \*?(?:F|E)\*?)?$/; // Moxfield: 1 Collector Ouphe (PLST) MH1-158 *F*
    var mainboardRE = /^Main ?(b|B)oard:?/;

    // Loop through all the cards in the main deck field
    in_sb = false;
    for (i = 0; i < deckmain.length; i++) {
        deckmain[i] = deckmain[i].trim()
        deckmain[i] = deckmain[i].replace("\"", "");
        deckmain[i] = deckmain[i].replace(/\*+/, "");

        if (mainboardRE.exec(deckmain[i]) != null) {
            in_sb = false;
        }
        // Parse for Magic Workstation style deck
        else if (mwsRE.exec(deckmain[i]) != null) {
            quantity = mwsRE.exec(deckmain[i])[1];
            card = mwsRE.exec(deckmain[i])[2];

            card = recognizeCard(card, quantity);
        }

        // Parse for Magic Workstation sideboards
        else if (mwssbRE.exec(deckmain[i]) != null) {
            quantity = mwssbRE.exec(deckmain[i])[1];
            card = mwssbRE.exec(deckmain[i])[2];

            card = recognizeCard(card, quantity, 'side');
        }

        else if (moxfieldRE.exec(deckmain[i]) != null) {
          quantity = moxfieldRE.exec(deckmain[i])[1];
          card = moxfieldRE.exec(deckmain[i])[2];

          if (in_sb) {
            card = recognizeCard(card, quantity, 'side');
          } else {
            card = recognizeCard(card, quantity);
          }
        }


        // Parse for MTGO/TappedOut style decks
        else if (mtgoRE.exec(deckmain[i]) != null) {
            quantity = mtgoRE.exec(deckmain[i])[1];
            card = mtgoRE.exec(deckmain[i])[2];

            if (in_sb) { // TappedOut style Sideboard listing
                card = recognizeCard(card, quantity, 'side');
            } else {
                card = recognizeCard(card, quantity);
            }
        }

        // Parse for MTGO style sideboard cards
        else if (mtgosbRE.exec(deckmain[i]) != null) {
            quantity = mtgosbRE.exec(deckmain[i])[1];
            card = mtgosbRE.exec(deckmain[i])[2];

            if(quantity == undefined) { quantity = "1"; }

            card = recognizeCard(card, quantity, 'side');
        }

        // If we see "Sideboard:", then we're in the TappedOut style sideboard entries from now on
        else if (tosbRE.test(deckmain[i])) { in_sb = true; }

        // Assume anything else is 1x cardname
        else {
            //addUnparseable(deckmain[i]);
            if(deckmain[i].trim() != '') {
                card = deckmain[i];
                quantity = '1';
                card = recognizeCard(card, quantity);
            }
        }
    }

    // Now we get to do the same for the sideboard, but we only have to worry about TCG/MTGO and Moxfield style entries
    for (i = 0; i < deckside.length; i++) {
        deckside[i] = deckside[i].replace("\"", "");
        if (moxfieldRE.exec(deckside[i]) != null) {
          quantity = moxfieldRE.exec(deckside[i])[1];
          card = moxfieldRE.exec(deckside[i])[2];
          card = recognizeCard(card, quantity, 'side');
        } else if (mtgoRE.exec(deckside[i]) != null) {
            quantity = mtgoRE.exec(deckside[i])[1];
            card = mtgoRE.exec(deckside[i])[2];
            card = recognizeCard(card, quantity, 'side');
        } else {
            // Could not be parsed, store in appropriate array
            //addUnparseable(deckside[i]);
            if(deckside[i] != '') {
                card = deckside[i];
                quantity = '1';
                card = recognizeCard(card, quantity, 'side');
            }
        }
    }

    // Now we need to sort the deck lists, with the sideboard always being sorted alphabetically
    if ( $('#sortorderfloat input[name=sortorder]:checked').prop('id') == 'sortorder1' ) { // alpabetical
        maindeck = sortDecklist(maindeck, 'alphabetically');
        sideboard = sortDecklist(sideboard, 'alphabetically');
    }
    else if ( $('#sortorderfloat input[name=sortorder]:checked').prop('id') == 'sortorder2' ) { // CMC
        maindeck = sortDecklist(maindeck, 'cmc');
        sideboard = sortDecklist(sideboard, 'alphabetically');
    }
    else if ( $('#sortorderfloat input[name=sortorder]:checked').prop('id') == 'sortorder3' ) { // color
        maindeck = sortDecklist(maindeck, 'color');
        sideboard = sortDecklist(sideboard, 'alphabetically');
    }
    else if ( $('#sortorderfloat input[name=sortorder]:checked').prop('id') == 'sortorder4' ) { // numeric
        maindeck = sortDecklist(maindeck, 'numerically');
        sideboard = sortDecklist(sideboard, 'alphabetically');
    }
    else if ( $('#sortorderfloat input[name=sortorder]:checked').prop('id') == 'sortorder6' ) { // type
        maindeck = sortDecklist(maindeck, 'type');
        sideboard = sortDecklist(sideboard, 'alphabetically');
    }

    // Check the card name against the card database. If it exists, add it to the
    // appropriate list (main or side), otherwise add it to the unrecognized map.
    function recognizeCard(card, quantity, list) {
        list = list || 'main';
        card = card.trim();

        //if (card.slice(0,2).toLowerCase() === 'ae') { recognized = objectHasPropertyCI(cards, '\u00e6'+card.slice(2)); }
        //else { recognized = objectHasPropertyCI(cards, card); }
        card = card.replace("’", "'").replace(" / ", " // ");
        recognized = objectHasPropertyCI(cards, card);

        // Always add the card to the list, regardless of if the card is recognized
        // Still, if not recognized, add it to its special dictionary (unrecognized)

        if (recognized) {
            if (recognized.f) {
              return recognizeCard(recognized.f, quantity, list);
            }
            list_add(list, recognized.n, quantity);
            goodcards.push(recognized);
        } else {
            if(card.includes("(Cmpn.)")) {
                list_add(list, card, quantity);
            } else {
                list_add(list, "?? "+card, quantity);
                unrecognized[htmlEncode(card)] = 1;
            }
        }
        return card;
    }

    // add the passed string to the unparseable array if it isn't empty or entirely whitespace
    function addUnparseable(line) {
        // only store if it's not a falsey value (empty string, etc.)
        // or entirely composed of whitespace
        if (htmlEncode(line) && !htmlEncode(line).match(/^\s+$/)) {
            unparseable.push(htmlEncode(line));
        }
    }

    // Case-insensitive property search, modified from:
    // http://stackoverflow.com/a/12484507/540162
    // Returns property value (properly-capitalized card name) if found, false otherwise
    function objectHasPropertyCI(obj, val) {
        for (var p in obj) {
            if (obj.hasOwnProperty(p) && p.toLowerCase() === val.toLowerCase()) {
                return obj[p];
            }
        }
        // If we got to the end and didn't find a card, check:
        // Is it exactly the first half of a DFC?
        // Don't want this in the main loop just in case.
        for (var p in obj) {
            if (p.includes(" // ")) {
              if (val.toLowerCase() === p.split(" // ")[0].toLowerCase()) {
                return obj[p];
              }
            }
        }
        return false;
    }
}

function sortDecklist(deck, sortorder) {

  // Sort the decklist alphabetically, if chosen
  if ( sortorder == 'alphabetically' ) {

    // Add a case insensitive field to sort by
    for (i = 0; i < deck.length; i++) { deck[i] = [ deck[i][0].toLowerCase(), deck[i][0], deck[i][1] ]; }

    deck.sort();

    // After sorting is done, we can remove the lower case index
    for (i = 0; i < deck.length; i++) { deck[i] = deck[i].splice(1, 2); }
  }

  // Sort the decklist by color, if chosen
  // White = A, Blue = B, Black = C, Red = D, Green = E, Gold = F, Artifact = G , Unknown = X, Land = Z
  else if ( sortorder == 'color' ) {
    var color_to_cards = {};

    for (i = 0; i < deck.length; i++) {

      // We're going to search by lower case
      var lcard = deck[i][0].toLowerCase();

      // Grab the card's color
      if (lcard in cards) { color = cards[ lcard ]['c']; }
      else { color = 'X'; } // Unknown

      // Create the color subarray
      if ( !(color in color_to_cards ) ) { color_to_cards[color] = []; }

      // Fix the Aetherling issue until the PDF things supports it
      lcard = lcard.replace('\u00c6', 'Ae').replace('\u00e6', 'ae');
      deck[i][0] = deck[i][0].replace('\u00c6', 'Ae').replace('\u00e6', 'ae');

      // Add the card to that array, including lower-case (only used for sorting)
      color_to_cards[color].push( [ lcard, deck[i][0], deck[i][1] ] );

    }

    // Get the list of colors in the deck
    color_to_cards_keys = Object.keys(color_to_cards).sort();

    // Sort each subcolor, then append them to the final array
    deck = []
    for (i = 0; i < color_to_cards_keys.length; i++) {
      // Push a blank entry onto deck (to separate colors)
      // unless the deck is empty
      if (deck.length !== 0) {
        deck.push(['', 0]);
      }

      color = color_to_cards_keys[i];

      color_to_cards[ color ].sort();   // color_to_cards['A']

      for (j = 0; j < color_to_cards[color].length; j++) {
        card = color_to_cards[color][j][1];
        quantity = color_to_cards[color][j][2];

        deck.push([card, quantity]);
      }
    }

    // We must clear out the 32nd entry, if it's blank, as it's at the top of the 2nd column
    if (deck.length > 31) {
      if (deck[31][1] == 0) {
        deck.splice(31, 1);
      }
    }
  }

  // Sort the decklist by CMC, if chosen
  else if ( sortorder == 'cmc' ) {
    var cmc_to_cards = {}

    for (i = 0; i < deck.length; i++) {

      // We're going to search by lower case
      var lcard = deck[i][0].toLowerCase();

      // Grab the card's cmc
      if (lcard in cards) { cmc = cards[ lcard ]['m']; }
      else { cmc = 100; } // Unknown

      // Break out no-mana-cost cards that aren't lands
      if(cmc == 99 && cards[lcard]['c'] != 'Z') {
        cmc = -1;
      }

      // Convert the CMC to a string, and pad zeroes (grr Javascript)
      cmc = cmc.toString();
      if ( cmc.length == 1 ) { cmc = '00' + cmc; }
      if ( cmc.length == 2 ) { cmc = '0' + cmc; }

      // Create the cmc subarray
      if ( !(cmc in cmc_to_cards ) ) { cmc_to_cards[cmc] = []; }

      // Fix the Aetherling issue until the PDF things supports it
      lcard = lcard.replace('\u00c6', 'Ae').replace('\u00e6', 'ae');
      deck[i][0] = deck[i][0].replace('\u00c6', 'Ae').replace('\u00e6', 'ae');

      // Add the card to that array, including lower-case (only used for sorting)
      cmc_to_cards[cmc].push( [ lcard, deck[i][0], deck[i][1] ] );

    }

    // Get the list of CMCs in the deck
    cmc_to_cards_keys = Object.keys(cmc_to_cards).sort();

    // Sort each CMC, then append them to the final array
    deck = []
    for (i = 0; i < cmc_to_cards_keys.length; i++) {
      // Push a blank entry onto deck (to separate CMCs)
      // unless the deck is empty
      if (deck.length !== 0) {
        deck.push(['', 0]);
      }

      cmc = cmc_to_cards_keys[i];

      cmc_to_cards[ cmc ].sort();

      for (j = 0; j < cmc_to_cards[cmc].length; j++) {
        card = cmc_to_cards[cmc][j][1];
        quantity = cmc_to_cards[cmc][j][2];

        deck.push([card, quantity]);
      }
    }

    // We must clear out the 32nd entry, if it's blank, as it's at the top of the 2nd column
    if (deck.length > 31) {
      if (deck[31][1] == 0) {
        deck.splice(31, 1);
      }
    }
  }

  // Sort the decklist numerically, if chosen
  else if ( sortorder == 'numerically' ) {

    // Add a case insensitive field, swap order around
    for (i = 0; i < deck.length; i++) {
      deck[i] = [ deck[i][1], deck[i][0].toLowerCase(), deck[i][0] ]
    }

    deck.sort();

    // After sorting is done, we can remove the lower case index
    for (i = 0; i < deck.length; i++) { deck[i] = [ deck[i][2], deck[i][0] ] }
  }

  // Sort the decklist by type, if chosen
  // Basically the same as color
  else if ( sortorder == 'type' ) {
    var type_to_cards = {};

    for (i = 0; i < deck.length; i++) {

      // We're going to search by lower case
      var lcard = deck[i][0].toLowerCase();

      // Grab the card's color
      if (lcard in cards) { type = cards[ lcard ]['y']; }
      else { type = 'X'; } // Unknown

      // Create the color subarray
      if ( !(type in type_to_cards ) ) { type_to_cards[type] = []; }

      // Fix the Aetherling issue until the PDF things supports it
      lcard = lcard.replace('\u00c6', 'Ae').replace('\u00e6', 'ae');
      deck[i][0] = deck[i][0].replace('\u00c6', 'Ae').replace('\u00e6', 'ae');

      // Add the card to that array, including lower-case (only used for sorting)
      type_to_cards[type].push( [ lcard, deck[i][0], deck[i][1] ] );

    }

    // Get the list of colors in the deck
    type_to_cards_keys = Object.keys(type_to_cards).sort();

    // Sort each subcolor, then append them to the final array
    deck = []
    for (i = 0; i < type_to_cards_keys.length; i++) {
      // Push a blank entry onto deck (to separate types)
      // unless the deck is empty
      if (deck.length !== 0) {
        deck.push(['', 0]);
      }

      type = type_to_cards_keys[i];

      type_to_cards[ type ].sort();

      for (j = 0; j < type_to_cards[type].length; j++) {
        card = type_to_cards[type][j][1];
        quantity = type_to_cards[type][j][2];

        deck.push([card, quantity]);
      }
    }

    // We must clear out the 32nd entry, if it's blank, as it's at the top of the 2nd column
    if (deck.length > 31) {
      if (deck[31][1] == 0) {
        deck.splice(31, 1);
      }
    }
  }

  // Get the card's true English name (ignoring any particular capitalization that someone may have done)
  for (i = 0; i < deck.length; i++) {
    var lcard = deck[i][0].toLowerCase()
    if (cards[ lcard ] != undefined) {
      deck[i][0] = cards[ lcard ]['n']
    }
  }

  // Return the deck
  return(deck);

}

// Stub to simplify updating deck and sideboard counts
// Adds a new entry for unique entries, increments existing entries for duplicates
function list_add(type, card, quantity) {
  if (type === 'main') {
    cardIndex = listContainsCard(maindeck,card);
    if (cardIndex !== -1) {
      // arggh, strings!
      maindeck[cardIndex][1] = parseInt(maindeck[cardIndex][1]) + parseInt(quantity) + '';
    } else {
      maindeck.push([card, quantity]);
    }
    maindeck_count += parseInt(quantity);
  } else if (type === 'side') {
    cardIndex = listContainsCard(sideboard,card);
    if (cardIndex !== -1) {
      // arggh, strings!
      sideboard[cardIndex][1] = parseInt(sideboard[cardIndex][1]) + parseInt(quantity) + '';
    } else {
      sideboard.push([card, quantity]);
    }
    sideboard_count += parseInt(quantity);
  }

  // Returns the index of the card:quantity pair within the given list, or -1 if not found
  function listContainsCard(list, card) {
    for (j=0; j < list.length; j++) {
      if (list[j][0] === card) {
        return j;
      }
    }
    return -1;
  }
}

function htmlEncode(string) {
  return string.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

$(document).ready(function() {
    $('#import-melee-csv-button').on('click', function(event) {
        importMeleeCSV(event);
    });
    $('#import-decklist-lol-button').on('click', async function(event) {
        await importDecklistLol(event);
    });
});

async function importDecklistLol(event) {
    let file = $('#decklist-file-input').prop('files')[0];
    if (!file) {
        alert("Please select a file!");
        return;
    }
    let playerNameRegex = /^Player: (\w+)\s?(.*)$/;
    let deckNameRegex = /^Deck Name: (.*)$/;
    let cardRegex = /^(\d+) (.+)$/;
    let dl;
    let isHighlander;
    let formatSelect = $("select[name=eventformat]");

    let firstDeck = true;
    let sideboard = false;
    let mainDeckText = "";
    let sideBoardText = "";

    // Decklist.lol exports all lists in one file, with lists separated by the line "=====".
    // Parse the decklists by iterating through each line.
    for await (let line of asyncLinesFromFile(file)) {
        if (playerNameRegex.test(line)) {
            // Player Name
            let result = playerNameRegex.exec(line);
            $("#firstname").val(result[1]);
            $("#lastname").val(result[2]);
        }
        else if (deckNameRegex.test(line)) {
            // Deck Name
            $("#deckname").val(deckNameRegex.exec(line)[1]);
        }
        else if (cardRegex.test(line)) {
            // Card -> Add to the appropriate board
            if (sideboard) {
                sideBoardText += line + "\n";
            }
            else {
                mainDeckText += line + "\n";
            }
        }
        else if (line === "Sideboard") {
            // All future cards for this deck are sideboard
            sideboard = true;
        }
        else if (line === "======") {
            // End of decklist: Generate this one and reset for the next
            $("#deckmain").val(mainDeckText);
            $("#deckside").val(sideBoardText);
            let warnings;

            if (firstDeck) {
                // Check whether we use the main template or the 7PH template
                let currentFormat = formatSelect.val()
                if (currentFormat !== "Highlander") {
                    // If Highlander has been chosen, assume all lists are 7PH.
                    // If Highlander hasn't been chosen, parse the first deck as 7PH.
                    // If there are errors, assume the lists are in the format chosen.
                    formatSelect.val("Highlander");
                    parseDecklist();
                    warnings = validateInput();
                    if (warnings.includes("E=")) {
                        // Decklist currently contains excess cards. Assume not 7PH.
                        formatSelect.val(currentFormat);
                    }
                }
                if (formatSelect.val() === "Highlander") {
                    dl = generateHLDecklistLayout();
                    isHighlander = true;
                }
                else {
                    dl = generateDecklistLayout();
                    isHighlander = false;
                }
                firstDeck = false;
            }
            else {
                dl.addPage();
            }
            parseDecklist();
            warnings = validateInput();
            if (isHighlander) {
                addHLTemplateToDL(dl);
                addHLMetadataToDL(dl);
                addHLCardsToDL(dl, warnings);
            }
            else {
                addTemplateToDL(dl);
                addMetaDataToDL(dl);
                addCardsToDL(dl);
            }

            sideboard = false;
            mainDeckText = "";
            sideBoardText = "";
        }
    }
    if (dl) {
        let filename = "decklists.pdf";
        savePDF(dl, filename);
        addLogoToDL(dl);
        let domdl = dl.output("dataurlstring");
        $("iframe").attr("src", domdl);
    }

}

async function * asyncLinesFromFile(file) {
    // Generator that asynchronously reads each line in a file.
    let textStream = file.stream().pipeThrough(
        new TextDecoderStream("utf-8", {fatal: true})
    );
    let regex = /\r\n?|\n/g;
    let remainder = "";
    let skipN = false;

    for await (let text of textStream) {
        text = remainder + text;

        let li = (skipN && text.startsWith("\n")) ? 1 : 0;
        regex.lastIndex = remainder.length || li;
        for (let m; (m = regex.exec(text)) !== null;) {
            yield text.slice(li, m.index);
            li = regex.lastIndex;
        }

        remainder = text.slice(li);
        skipN = !remainder && text.endsWith("\r");
    }
    yield remainder;
}


function importMeleeCSV(event) {
    let file = $('#decklist-file-input').prop('files')[0];
    if (!file) {
        alert("Please select a file!");
        return;
    }

    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: async function(results) {
            let firstDeck = true;
            let dl;
            let progress = $('#import-progress');
            let importButtons = $('#import-melee-csv-button, #import-decklist-lol-button');
            let total = results.data.length;

            importButtons.prop('disabled', true);
            progress.show();

            try {
            for (let i = 0; i < total; i++) {
                let data = results.data[i];

                // Update the counter and yield to the browser so it can repaint
                progress.text('Processing ' + (i + 1) + '/' + total + '...');
                await new Promise(resolve => setTimeout(resolve, 0));

                if (data.DecklistName) {
                    $('#deckname').val(data.DecklistName);
                }
                if (data.FormatName) {
                    $('#eventformat').val(data.FormatName);
                }
                if (data.OwnerFirstName) {
                    $('#firstname').val(data.OwnerFirstName);
                }
                if (data.OwnerLastName) {
                    $('#lastname').val(data.OwnerLastName);
                }

                if (data.Records && data.Records !== '[]') {
                    try {
                        let records = JSON.parse(data.Records.replace(/""/g, '"'));
                        let mainDeckText = '';
                        let sideBoardText = '';
                        let mainDeckCount = 0;
                        let isHighlander = true;
                        const basicLands = ["Mountain", "Island", "Swamp", "Plains", "Forest", "Wastes"];

                        records.forEach(function(card) {
                            if (card.c === 99) { // 99 indicates sideboard
                                sideBoardText += card.q + ' ' + card.n + '\n';
                            } else if (card.c === 4) { // 4 indicates Companion
                                sideBoardText += card.q + ' (Cmpn.) ' + card.n + '\n';
                            } else {
                                mainDeckText += card.q + ' ' + card.n + '\n';
                                mainDeckCount += card.q;
                                if (card.q > 1 && !basicLands.includes(card.n)) {
                                    isHighlander = false;
                                }
                            }
                        });

                        $('#deckmain').val(mainDeckText);
                        $('#deckside').val(sideBoardText);

                        if (mainDeckCount === 60 && isHighlander) {
                            $("select[name=eventformat]").val("Highlander");
                        }

                        parseDecklist();
                        let warnings = validateInput();

                        if (firstDeck) {
                            if ($("select[name=eventformat]").val() == "Highlander") {
                                dl = generateHLDecklistLayout();
                            } else {
                                dl = generateDecklistLayout();
                            }
                            firstDeck = false;
                        } else {
                            dl.addPage();
                        }

                        if ($("select[name=eventformat]").val() == "Highlander") {
                            addHLTemplateToDL(dl);
                            addHLMetadataToDL(dl);
                            addHLCardsToDL(dl, warnings);
                        } else {
                            addTemplateToDL(dl);
                            addMetaDataToDL(dl);
                            addCardsToDL(dl);
                        }
                    } catch (e) {
                        alert('Error processing row ' + (i + 2) + ': ' + e);
                    }
                }
            }

            if (dl) {
                progress.text('Generating PDF...');
                await new Promise(resolve => setTimeout(resolve, 0));

                let filename = "decklists.pdf";
                savePDF(dl, filename);
                
                addLogoToDL(dl);
                let domdl = dl.output('dataurlstring');
                $('iframe').attr('src', domdl);
            }
            } finally {
                progress.hide().text('');
                importButtons.prop('disabled', false);
            }
        }
    });
}
