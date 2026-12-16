/* Dad's daily reading gate (adult profile).
   When the 15-minute play clock runs out, the Dad profile unlocks the games by reading, not by the
   kids' 10-correct-answer quiz: 5 vocabulary words, a short American history passage, and an
   inspirational quote. Content is picked by the local date, so it changes every day and cycles
   through the whole bank before repeating (vocab: no word repeats until all have been shown).
   Progress for the day is saved on Dad's profile (profile.dadRead), so leaving and coming back resumes. */
(function (global) {
  'use strict';

  /* ---------------- Vocabulary bank: [word, part of speech, definition, example] ---------------- */
  var VOCAB = [
    ['abate', 'verb', 'to become less intense or widespread', 'The storm finally began to abate around midnight.'],
    ['abscond', 'verb', 'to leave hurriedly and secretly, often to avoid capture', 'The treasurer absconded with the club\'s funds.'],
    ['acerbic', 'adjective', 'sharp and forthright in tone', 'Her acerbic review left the playwright speechless.'],
    ['acrimony', 'noun', 'bitterness or ill feeling', 'The negotiations ended in acrimony.'],
    ['adroit', 'adjective', 'clever or skillful in using the hands or mind', 'He was adroit at steering the discussion back on topic.'],
    ['alacrity', 'noun', 'brisk and cheerful readiness', 'She accepted the invitation with alacrity.'],
    ['ameliorate', 'verb', 'to make something bad better', 'The new policy was meant to ameliorate the housing shortage.'],
    ['anachronism', 'noun', 'something placed in the wrong historical period', 'A wristwatch on a medieval knight would be an anachronism.'],
    ['antipathy', 'noun', 'a deep dislike', 'He felt a lasting antipathy toward bullies.'],
    ['apocryphal', 'adjective', 'widely told but probably not true', 'The story of the cherry tree is largely apocryphal.'],
    ['approbation', 'noun', 'approval or praise', 'The plan won the approbation of the board.'],
    ['assiduous', 'adjective', 'showing great care and persistent effort', 'Years of assiduous practice made her a master.'],
    ['audacious', 'adjective', 'bold and daring, sometimes recklessly so', 'It was an audacious plan to cross the desert on foot.'],
    ['auspicious', 'adjective', 'suggesting a good chance of success', 'Clear skies made an auspicious start to the voyage.'],
    ['belie', 'verb', 'to give a false impression of', 'His calm voice belied his nervousness.'],
    ['bellicose', 'adjective', 'eager to fight or argue', 'The bellicose speech alarmed the neighboring countries.'],
    ['benevolent', 'adjective', 'kind and well meaning', 'A benevolent donor paid for the new library.'],
    ['bolster', 'verb', 'to support or strengthen', 'The new evidence bolstered her argument.'],
    ['cacophony', 'noun', 'a harsh mixture of sounds', 'A cacophony of car horns greeted us downtown.'],
    ['cajole', 'verb', 'to persuade by flattery or gentle urging', 'He cajoled his brother into helping with the yard work.'],
    ['callow', 'adjective', 'inexperienced and immature', 'The callow recruit learned quickly in the field.'],
    ['candor', 'noun', 'openness and honesty', 'I appreciated the candor of her reply.'],
    ['capitulate', 'verb', 'to give in or surrender', 'After a long siege, the fort was forced to capitulate.'],
    ['castigate', 'verb', 'to criticize harshly', 'The editorial castigated the council for the delay.'],
    ['circumspect', 'adjective', 'careful to consider all circumstances and risks', 'She was circumspect about sharing her plans.'],
    ['clandestine', 'adjective', 'kept secret, often because it is not allowed', 'They held a clandestine meeting after dark.'],
    ['cogent', 'adjective', 'clear, logical, and convincing', 'He made a cogent case for the reform.'],
    ['commensurate', 'adjective', 'matching in size, amount, or degree', 'The pay should be commensurate with the responsibility.'],
    ['compunction', 'noun', 'a feeling of guilt that keeps someone from acting', 'He showed no compunction about cutting in line.'],
    ['conundrum', 'noun', 'a confusing and difficult problem', 'Paying for college was a real conundrum for the family.'],
    ['copious', 'adjective', 'abundant; in large amounts', 'She took copious notes during the lecture.'],
    ['corroborate', 'verb', 'to confirm or support with evidence', 'Two witnesses corroborated his account.'],
    ['credulous', 'adjective', 'too ready to believe things', 'A credulous buyer fell for the scam.'],
    ['cursory', 'adjective', 'hasty and not thorough', 'A cursory glance at the contract missed the fine print.'],
    ['dearth', 'noun', 'a scarcity or lack', 'There was a dearth of affordable housing in the city.'],
    ['decorum', 'noun', 'behavior that is proper and polite', 'The students behaved with decorum during the ceremony.'],
    ['deference', 'noun', 'respectful submission to another\'s wishes or judgment', 'Out of deference to her elders, she waited to speak.'],
    ['deleterious', 'adjective', 'causing harm or damage', 'Smoking has deleterious effects on health.'],
    ['demur', 'verb', 'to raise objections or show reluctance', 'When asked to work the weekend, he demurred.'],
    ['desultory', 'adjective', 'lacking a plan or purpose; disconnected', 'They made desultory conversation while waiting.'],
    ['diatribe', 'noun', 'a forceful and bitter verbal attack', 'The column turned into a diatribe against modern music.'],
    ['diffident', 'adjective', 'shy and lacking self-confidence', 'The diffident student rarely raised his hand.'],
    ['dilatory', 'adjective', 'slow to act; causing delay', 'The agency was criticized for its dilatory response.'],
    ['discerning', 'adjective', 'having good judgment', 'A discerning reader noticed the clue in chapter one.'],
    ['disparate', 'adjective', 'essentially different in kind', 'The committee brought together people from disparate backgrounds.'],
    ['ebullient', 'adjective', 'cheerful and full of energy', 'She was ebullient after hearing the good news.'],
    ['eclectic', 'adjective', 'drawn from a wide variety of sources', 'His music collection is wonderfully eclectic.'],
    ['efficacy', 'noun', 'the ability to produce a desired result', 'The trial tested the efficacy of the new vaccine.'],
    ['egregious', 'adjective', 'outstandingly bad; shocking', 'It was an egregious error for an experienced accountant.'],
    ['eloquent', 'adjective', 'fluent and persuasive in speaking or writing', 'She gave an eloquent tribute to her mentor.'],
    ['emulate', 'verb', 'to imitate in order to equal or surpass', 'Young players try to emulate their heroes.'],
    ['enervate', 'verb', 'to weaken or drain of energy', 'The long heat wave enervated the whole town.'],
    ['ephemeral', 'adjective', 'lasting for a very short time', 'Fame on social media can be ephemeral.'],
    ['equanimity', 'noun', 'calmness, especially under stress', 'He accepted the bad news with equanimity.'],
    ['equivocate', 'verb', 'to use unclear language to avoid committing to a position', 'The candidate equivocated when asked about taxes.'],
    ['erudite', 'adjective', 'having or showing great knowledge', 'The erudite professor could quote from a dozen languages.'],
    ['eschew', 'verb', 'to deliberately avoid', 'She eschews processed food whenever she can.'],
    ['exacerbate', 'verb', 'to make a problem worse', 'The drought was exacerbated by record heat.'],
    ['exculpate', 'verb', 'to clear from blame', 'New DNA evidence exculpated the prisoner.'],
    ['exonerate', 'verb', 'to officially declare someone free of blame', 'The court exonerated him after twenty years.'],
    ['expedient', 'adjective', 'convenient and practical, though possibly improper', 'Taking the shortcut was expedient but risky.'],
    ['extol', 'verb', 'to praise enthusiastically', 'Critics extolled the film\'s photography.'],
    ['facetious', 'adjective', 'joking, often inappropriately', 'He was only being facetious when he offered to buy the stadium.'],
    ['fastidious', 'adjective', 'very attentive to detail and hard to please', 'The fastidious chef inspected every plate.'],
    ['feckless', 'adjective', 'lacking initiative or responsibility', 'The feckless manager let the project drift.'],
    ['fortuitous', 'adjective', 'happening by chance, often luckily', 'A fortuitous meeting led to her first job.'],
    ['frugal', 'adjective', 'careful with money or resources', 'Their frugal habits let them save for a house.'],
    ['garrulous', 'adjective', 'very talkative, especially about trivial things', 'The garrulous barber told stories all afternoon.'],
    ['gregarious', 'adjective', 'fond of company; sociable', 'He is gregarious and makes friends easily.'],
    ['hackneyed', 'adjective', 'overused and unoriginal', 'The speech was full of hackneyed phrases.'],
    ['halcyon', 'adjective', 'peaceful, happy, and prosperous, often of a past time', 'She remembered the halcyon summers of her childhood.'],
    ['hapless', 'adjective', 'unlucky', 'The hapless traveler missed three connecting flights.'],
    ['iconoclast', 'noun', 'a person who attacks cherished beliefs or institutions', 'The iconoclast questioned every tradition in the field.'],
    ['idiosyncrasy', 'noun', 'a distinctive habit or quirk', 'Wearing two watches was one of his idiosyncrasies.'],
    ['ignominious', 'adjective', 'deserving or causing public disgrace', 'The champions suffered an ignominious defeat.'],
    ['immutable', 'adjective', 'unchanging over time', 'The laws of physics are often described as immutable.'],
    ['impecunious', 'adjective', 'having little or no money', 'As an impecunious student, he walked everywhere.'],
    ['imperious', 'adjective', 'arrogantly domineering', 'Her imperious tone annoyed the staff.'],
    ['impetuous', 'adjective', 'acting quickly without thought', 'An impetuous decision cost him the game.'],
    ['impugn', 'verb', 'to call into question the truth or honesty of', 'He refused to let anyone impugn his integrity.'],
    ['inchoate', 'adjective', 'just begun and not fully formed', 'The idea was still inchoate when he pitched it.'],
    ['incorrigible', 'adjective', 'not able to be corrected or reformed', 'The incorrigible prankster struck again.'],
    ['indolent', 'adjective', 'lazy; avoiding activity', 'The indolent cat slept through the afternoon.'],
    ['ineffable', 'adjective', 'too great or extreme to be expressed in words', 'She felt an ineffable joy holding her newborn.'],
    ['ingenuous', 'adjective', 'innocent and unsuspecting', 'His ingenuous questions showed he truly wanted to learn.'],
    ['inimical', 'adjective', 'hostile or harmful', 'Constant noise is inimical to concentration.'],
    ['innocuous', 'adjective', 'not harmful or offensive', 'What seemed an innocuous remark started an argument.'],
    ['inscrutable', 'adjective', 'impossible to understand or interpret', 'Her inscrutable smile gave nothing away.'],
    ['insipid', 'adjective', 'lacking flavor or interest', 'The soup was insipid until we added salt.'],
    ['intransigent', 'adjective', 'refusing to change one\'s views', 'Both sides remained intransigent, and talks collapsed.'],
    ['inundate', 'verb', 'to overwhelm with things to deal with', 'The office was inundated with applications.'],
    ['inveterate', 'adjective', 'having a habit or interest that is long established', 'He is an inveterate collector of old maps.'],
    ['irascible', 'adjective', 'easily angered', 'The irascible coach yelled at every mistake.'],
    ['laconic', 'adjective', 'using very few words', 'His laconic reply was a simple "No."'],
    ['laudable', 'adjective', 'deserving praise', 'Her efforts to clean the river were laudable.'],
    ['loquacious', 'adjective', 'talkative', 'The loquacious host kept the dinner lively.'],
    ['lucid', 'adjective', 'clear and easy to understand', 'Her lucid explanation ended the confusion.'],
    ['magnanimous', 'adjective', 'generous or forgiving, especially toward a rival', 'The champion was magnanimous in victory.'],
    ['malleable', 'adjective', 'easily shaped or influenced', 'Gold is malleable and can be hammered into thin sheets.'],
    ['maverick', 'noun', 'an independent-minded person who goes against the group', 'The maverick senator voted against his own party.'],
    ['mendacious', 'adjective', 'lying; untruthful', 'The mendacious witness was quickly exposed.'],
    ['mercurial', 'adjective', 'subject to sudden changes of mood', 'His mercurial temper kept everyone guessing.'],
    ['meticulous', 'adjective', 'showing great attention to detail', 'She kept meticulous records of every expense.'],
    ['mitigate', 'verb', 'to make less severe', 'Planting trees can help mitigate summer heat.'],
    ['mundane', 'adjective', 'ordinary and dull', 'Even mundane chores feel lighter with music.'],
    ['nefarious', 'adjective', 'wicked or criminal', 'The villain revealed his nefarious scheme.'],
    ['obdurate', 'adjective', 'stubbornly refusing to change', 'The obdurate landlord refused every compromise.'],
    ['obfuscate', 'verb', 'to make unclear or confusing', 'Technical jargon can obfuscate a simple idea.'],
    ['obsequious', 'adjective', 'overly eager to please or obey', 'The obsequious assistant agreed with everything.'],
    ['obstinate', 'adjective', 'stubbornly refusing to change', 'The obstinate mule would not move.'],
    ['onerous', 'adjective', 'burdensome; involving much effort', 'Filing the paperwork was an onerous task.'],
    ['opulent', 'adjective', 'rich and luxurious', 'The opulent ballroom glittered with chandeliers.'],
    ['oscillate', 'verb', 'to swing back and forth', 'Public opinion oscillated between the two plans.'],
    ['ostentatious', 'adjective', 'showy in a way meant to impress', 'He drove an ostentatious sports car.'],
    ['palliate', 'verb', 'to ease without curing', 'The medicine palliates the pain but does not cure the illness.'],
    ['paradigm', 'noun', 'a typical example or model of something', 'The discovery changed the scientific paradigm.'],
    ['parsimonious', 'adjective', 'unwilling to spend money; stingy', 'The parsimonious owner turned off the heat at night.'],
    ['paucity', 'noun', 'a small or insufficient amount', 'A paucity of evidence weakened the case.'],
    ['pedantic', 'adjective', 'overly concerned with minor details or rules', 'His pedantic corrections annoyed the group.'],
    ['penchant', 'noun', 'a strong liking for something', 'She has a penchant for spicy food.'],
    ['perfunctory', 'adjective', 'done with little effort or care', 'He gave a perfunctory nod and walked away.'],
    ['pernicious', 'adjective', 'having a harmful effect, especially gradually', 'Gossip can have a pernicious effect on a team.'],
    ['perspicacious', 'adjective', 'having keen insight', 'The perspicacious detective noticed the missing button.'],
    ['pertinacious', 'adjective', 'holding firmly to an opinion or course of action', 'The pertinacious reporter kept asking the question.'],
    ['phlegmatic', 'adjective', 'calm and unemotional', 'His phlegmatic manner steadied the crew.'],
    ['placate', 'verb', 'to calm someone who is angry', 'She tried to placate the upset customer with a refund.'],
    ['pragmatic', 'adjective', 'practical rather than idealistic', 'They took a pragmatic approach to the budget.'],
    ['precarious', 'adjective', 'not securely held; likely to fall or fail', 'The ladder stood in a precarious position.'],
    ['predilection', 'noun', 'a preference or liking', 'He has a predilection for old Western films.'],
    ['prodigal', 'adjective', 'wastefully extravagant', 'His prodigal spending drained the inheritance.'],
    ['proliferate', 'verb', 'to increase rapidly in number', 'Coffee shops proliferated across the neighborhood.'],
    ['propensity', 'noun', 'a natural tendency to behave in a certain way', 'He has a propensity for exaggeration.'],
    ['prosaic', 'adjective', 'commonplace; lacking imagination', 'The report gave a prosaic account of an exciting trip.'],
    ['querulous', 'adjective', 'complaining in a whining way', 'A querulous voice complained about the wait.'],
    ['quixotic', 'adjective', 'idealistic but impractical', 'His quixotic plan to sail around the world alone worried his friends.'],
    ['rancorous', 'adjective', 'full of bitterness or resentment', 'The divorce became a rancorous battle.'],
    ['recalcitrant', 'adjective', 'stubbornly resistant to authority', 'The recalcitrant engine refused to start.'],
    ['recondite', 'adjective', 'little known; hard to understand', 'The lecture covered recondite points of grammar.'],
    ['redoubtable', 'adjective', 'inspiring respect or fear, often for ability', 'She was a redoubtable opponent in debate.'],
    ['refute', 'verb', 'to prove a statement or theory wrong', 'The experiment refuted the old hypothesis.'],
    ['relegate', 'verb', 'to assign to a lower or less important position', 'The old files were relegated to the basement.'],
    ['reproach', 'verb', 'to express disapproval or disappointment', 'She reproached herself for forgetting his birthday.'],
    ['reticent', 'adjective', 'not revealing one\'s thoughts readily', 'He was reticent about his plans.'],
    ['sagacious', 'adjective', 'having good judgment; wise', 'The sagacious judge listened to both sides.'],
    ['salient', 'adjective', 'most noticeable or important', 'The summary highlighted the salient facts.'],
    ['sanguine', 'adjective', 'optimistic, especially in a difficult situation', 'She remained sanguine despite the setback.'],
    ['scrupulous', 'adjective', 'very careful and honest', 'Scrupulous record keeping prevented mistakes.'],
    ['solicitous', 'adjective', 'showing care or concern for someone', 'The solicitous nurse checked on him every hour.'],
    ['soporific', 'adjective', 'tending to cause sleep', 'The soporific lecture had half the class dozing.'],
    ['sporadic', 'adjective', 'occurring at irregular intervals', 'Sporadic gunfire could be heard in the distance.'],
    ['spurious', 'adjective', 'false or not genuine', 'The article relied on spurious statistics.'],
    ['stoic', 'adjective', 'enduring hardship without complaint', 'He was stoic through the long delay.'],
    ['stolid', 'adjective', 'calm and showing little emotion', 'The stolid guard did not react to the noise.'],
    ['succinct', 'adjective', 'briefly and clearly expressed', 'Please keep your answer succinct.'],
    ['superfluous', 'adjective', 'more than is needed', 'The editor cut the superfluous paragraphs.'],
    ['surreptitious', 'adjective', 'done secretly', 'He took a surreptitious glance at his phone.'],
    ['sycophant', 'noun', 'a person who flatters powerful people to gain advantage', 'The king was surrounded by sycophants.'],
    ['taciturn', 'adjective', 'reserved; saying little', 'The taciturn farmer answered with a nod.'],
    ['tangential', 'adjective', 'only slightly related to the main subject', 'His tangential remarks slowed the meeting.'],
    ['temerity', 'noun', 'excessive confidence or boldness; audacity', 'He had the temerity to question the judge.'],
    ['tenacious', 'adjective', 'holding firmly; persistent', 'The tenacious climber reached the summit.'],
    ['torpid', 'adjective', 'sluggish and inactive', 'The bear was torpid after its long winter sleep.'],
    ['tractable', 'adjective', 'easy to control or deal with', 'The problem proved more tractable than expected.'],
    ['trenchant', 'adjective', 'sharp, clear, and forceful', 'Her trenchant criticism changed the debate.'],
    ['truculent', 'adjective', 'eager to argue or fight', 'The truculent customer demanded to see the manager.'],
    ['ubiquitous', 'adjective', 'present everywhere', 'Smartphones have become ubiquitous.'],
    ['umbrage', 'noun', 'offense or annoyance', 'He took umbrage at the suggestion that he had cheated.'],
    ['vacillate', 'verb', 'to waver between options', 'She vacillated between the two job offers.'],
    ['venerate', 'verb', 'to regard with great respect', 'The town venerated the old teacher.'],
    ['veracity', 'noun', 'truthfulness', 'The lawyer questioned the veracity of the statement.'],
    ['verbose', 'adjective', 'using more words than needed', 'His verbose email could have been two sentences.'],
    ['vex', 'verb', 'to annoy or worry', 'The constant delays vexed the passengers.'],
    ['vicarious', 'adjective', 'experienced through someone else', 'Parents feel vicarious pride in their children\'s wins.'],
    ['vilify', 'verb', 'to speak about someone in an abusively negative way', 'The press vilified the coach after the loss.'],
    ['vindicate', 'verb', 'to clear of blame or show to be right', 'The results vindicated her unusual strategy.'],
    ['vociferous', 'adjective', 'loud and forceful in expressing opinions', 'Vociferous fans booed the referee.'],
    ['wanton', 'adjective', 'deliberate and unprovoked, or done without restraint', 'The storm left a trail of wanton destruction.'],
    ['wary', 'adjective', 'cautious about possible problems', 'Investors were wary after the crash.'],
    ['zealous', 'adjective', 'showing great energy and enthusiasm for a cause', 'A zealous volunteer organized the fundraiser.']
  ];

  /* ---------------- American history passages: { title, era, text } ---------------- */
  var HISTORY = [
    { title: 'The Declaration of Independence', era: 'July 4, 1776', text: 'By the summer of 1776, the American colonies had been fighting Great Britain for more than a year, yet many colonists still hoped for reconciliation. Opinion shifted after fighting spread and after Thomas Paine\'s pamphlet Common Sense argued that the colonies should be free. In June 1776, Richard Henry Lee of Virginia introduced a resolution in the Second Continental Congress declaring that the colonies "are, and of right ought to be, free and independent States." Congress appointed a committee of five, including Thomas Jefferson, John Adams, and Benjamin Franklin, to draft a statement. Jefferson wrote most of the text, which declared that all men are created equal and have rights to life, liberty, and the pursuit of happiness. On July 2, Congress voted for independence, and on July 4 it adopted the Declaration. The document explained the colonies\' reasons for separating and listed grievances against King George III. Printed copies spread quickly, and it was read aloud to George Washington\'s troops in New York. The Declaration did not end the war, which continued until 1783, but it announced to the world that a new nation had been born.' },
    { title: 'Washington Crosses the Delaware', era: 'December 25–26, 1776', text: 'Late in 1776, the American cause looked close to collapse. George Washington\'s Continental Army had been driven out of New York and across New Jersey, and many enlistments were set to expire at the end of December. Washington decided on a bold move. On Christmas night, in freezing rain and snow, he led about 2,400 soldiers across the ice-choked Delaware River from Pennsylvania into New Jersey. The crossing took far longer than planned, and the army did not begin its march to Trenton until the early morning hours. There, Hessian soldiers hired to fight for the British were surprised after the holiday. The battle lasted less than two hours. The Americans captured roughly 900 prisoners and suffered very few casualties. A week later, Washington won another victory at Princeton. The two successes were small in military terms, but they lifted morale across the colonies and encouraged soldiers to reenlist. The campaign showed that the Continental Army could defeat well-trained professional troops, and it helped keep the Revolution alive through a desperate winter.' },
    { title: 'The Constitutional Convention', era: 'Philadelphia, summer of 1787', text: 'After independence, the United States was governed under the Articles of Confederation, which created a weak national government that could not tax or regulate trade between the states. Economic trouble and unrest, including Shays\' Rebellion in Massachusetts, convinced many leaders that a stronger framework was needed. In May 1787, delegates from twelve states, Rhode Island sent none, gathered at the Pennsylvania State House in Philadelphia. George Washington was chosen to preside. The delegates soon decided to write an entirely new constitution rather than simply revise the Articles. Debate was intense over how states would be represented in Congress. The Great Compromise created a two-house legislature, with representation by population in the House and equal representation for each state in the Senate. Other compromises dealt with slavery and trade. The work was done largely in secret during a hot summer. On September 17, 1787, thirty-nine delegates signed the Constitution. It then went to the states, and after vigorous debate between Federalists and Anti-Federalists, it was ratified, taking effect in 1789.' },
    { title: 'The Louisiana Purchase', era: '1803', text: 'At the start of the nineteenth century, Spain controlled the vast Louisiana Territory west of the Mississippi River, including the port of New Orleans, which was vital to American farmers who shipped goods downriver. In 1800, Spain secretly transferred the territory to France, then ruled by Napoleon Bonaparte. President Thomas Jefferson worried that France might block American trade. He sent James Monroe to join Robert Livingston in Paris, with instructions to try to buy New Orleans and West Florida. Meanwhile, France had lost its army in Saint-Domingue, present-day Haiti, to disease and to the Haitian Revolution, and war with Britain loomed. Napoleon decided to sell. In April 1803, French officials offered the entire territory. The Americans agreed to pay about 15 million dollars, roughly four cents an acre, for about 828,000 square miles. The Constitution did not explicitly give the president power to acquire new territory, and Jefferson, normally a strict interpreter, hesitated, but he accepted the deal. The Senate approved the treaty, and the United States formally took possession in December 1803. The purchase doubled the size of the country and opened the West to exploration and settlement.' },
    { title: 'The Lewis and Clark Expedition', era: '1804–1806', text: 'Shortly after the Louisiana Purchase, President Thomas Jefferson chose his secretary, Captain Meriwether Lewis, to lead an expedition to explore the West and find a water route to the Pacific Ocean. Lewis asked Lieutenant William Clark to share command. Their group, later called the Corps of Discovery, left the St. Louis area in May 1804 and traveled up the Missouri River. That winter they camped among the Mandan and Hidatsa peoples in present-day North Dakota, where they met the French-Canadian trader Toussaint Charbonneau and his Shoshone wife, Sacagawea. She joined the expedition with her infant son and later helped as an interpreter and guide. In 1805 the Corps crossed the Rocky Mountains with horses obtained from the Shoshone and continued by river to the Pacific coast, where they spent the winter at Fort Clatsop. The expedition returned to St. Louis in September 1806. Lewis and Clark produced detailed maps, kept journals, and recorded plants, animals, and Native nations they encountered. Their journey strengthened American claims to the Oregon Country and inspired later westward expansion.' },
    { title: 'The Erie Canal', era: 'Opened in 1825', text: 'In the early 1800s, moving goods between the Atlantic coast and the growing settlements of the interior was slow and expensive, because goods often had to travel over rough roads. New York leaders proposed a canal linking the Hudson River at Albany with Lake Erie at Buffalo, crossing more than 360 miles. Many critics mocked the idea as "Clinton\'s Ditch," after Governor DeWitt Clinton, who championed it. Construction began on July 4, 1817. Much of the work was done by laborers, including many Irish immigrants, using hand tools, horses, and simple machines. Engineers solved difficult problems, such as crossing valleys and raising boats over changes in elevation with a series of locks. The canal was completed in 1825. Clinton celebrated by traveling from Buffalo to New York City and pouring Lake Erie water into the Atlantic, a ceremony known as the Wedding of the Waters. The canal cut shipping costs dramatically and shortened travel time. New York City grew into the nation\'s leading port, cities such as Rochester and Buffalo boomed, and a wave of canal building spread to other states.' },
    { title: 'The Indian Removal Act and the Trail of Tears', era: '1830–1839', text: 'As white settlers pushed into the Southeast in search of farmland, pressure grew to remove Native nations living there. In 1830, President Andrew Jackson signed the Indian Removal Act, which authorized the federal government to negotiate treaties exchanging Native lands in the East for territory west of the Mississippi River. The Cherokee Nation, which had adopted a written constitution and whose citizen Sequoyah had created a syllabary for the Cherokee language, resisted removal through legal means. In Worcester v. Georgia in 1832, the Supreme Court ruled that Georgia laws had no force within Cherokee territory, but the decision was not enforced. In 1835, a small group of Cherokees signed the Treaty of New Echota, which most of the nation opposed. In 1838, federal troops forced thousands of Cherokees into camps and then marched them west. Thousands died from disease, exposure, and hunger along the routes, which became known as the Trail of Tears. The Choctaw, Chickasaw, Creek, and Seminole nations were also forced from their homelands during this era.' },
    { title: 'The Seneca Falls Convention', era: 'July 19–20, 1848', text: 'In the 1840s, many American women who worked in movements such as abolition found that they were often denied the right to speak or vote in public meetings. Elizabeth Cady Stanton and Lucretia Mott, who had met at the World Anti-Slavery Convention in London in 1840, decided to organize a gathering devoted to women\'s rights. With the help of local women, they announced a convention in Seneca Falls, New York. On July 19 and 20, 1848, about three hundred people attended the Wesleyan Chapel. Stanton presented the Declaration of Sentiments, modeled on the Declaration of Independence, which stated that "all men and women are created equal" and listed grievances, including the denial of the vote, property rights, and equal access to education and employment. The resolution calling for women\'s suffrage was the most controversial, but it passed after Frederick Douglass, the only African American known to have attended, spoke in its favor. About one hundred people signed the document. The convention is widely regarded as the formal beginning of the organized women\'s rights movement in the United States.' },
    { title: 'The Gettysburg Address', era: 'November 19, 1863', text: 'In early July 1863, Union and Confederate armies fought at Gettysburg, Pennsylvania, in the bloodiest battle of the Civil War, with more than 50,000 casualties over three days. The Union victory ended Confederate General Robert E. Lee\'s invasion of the North. In the months that followed, Pennsylvania helped create a national cemetery for the soldiers who had died there. On November 19, 1863, thousands gathered for the cemetery\'s dedication. The main speaker was Edward Everett, a famous orator, who spoke for about two hours. President Abraham Lincoln then delivered remarks lasting only about two minutes. He began by recalling that the nation was "conceived in Liberty, and dedicated to the proposition that all men are created equal." He said the living must ensure that the soldiers "shall not have died in vain" and that government "of the people, by the people, for the people, shall not perish from the earth." Newspaper reactions were mixed at the time, but the speech came to be seen as one of the greatest in American history. It redefined the war as a struggle not only to preserve the Union but also to fulfill the promise of equality.' },
    { title: 'The Transcontinental Railroad', era: 'Completed May 10, 1869', text: 'Before the railroad crossed the continent, travelers heading west faced months of difficult travel by wagon, or long sea voyages around South America or across Panama. In 1862, during the Civil War, President Abraham Lincoln signed the Pacific Railway Act, which authorized two companies to build a transcontinental line and supported them with loans and grants of land. The Union Pacific Railroad built westward from Omaha, Nebraska, while the Central Pacific Railroad built eastward from Sacramento, California. Labor was a major challenge. The Central Pacific hired thousands of Chinese immigrants, who did dangerous work blasting tunnels through the Sierra Nevada. The Union Pacific relied heavily on Irish immigrants and Civil War veterans. The crews worked through harsh weather and rough terrain, and many workers died. On May 10, 1869, the two lines met at Promontory Summit in Utah Territory, where a ceremonial golden spike was driven. The railroad reduced a cross-country journey to about a week, encouraged settlement of the West, and transformed the economy, while also bringing devastating consequences for Native nations and the bison herds of the Plains.' },
    { title: 'The Wright Brothers\' First Flight', era: 'December 17, 1903', text: 'Orville and Wilbur Wright ran a bicycle sales and repair shop in Dayton, Ohio, and became fascinated by the problem of flight. They studied the work of earlier pioneers, including Otto Lilienthal, and tested wing designs with kites and a wind tunnel they built themselves. The brothers realized that controlling an aircraft was the key challenge, and they developed a system called wing warping to control roll. Seeking steady winds and soft sand for landings, they traveled to Kitty Hawk, North Carolina, where they flew gliders in 1900, 1901, and 1902. In 1903 they returned with a powered machine fitted with a lightweight engine and two propellers of their own design. After an unsuccessful attempt on December 14, they tried again on the morning of December 17, near Kill Devil Hills. With Orville at the controls, the Flyer lifted off and flew for 12 seconds, covering 120 feet. The brothers made four flights that day; the longest, piloted by Wilbur, lasted 59 seconds and covered 852 feet. Few newspapers noticed at first, but the flights marked the beginning of powered, controlled, heavier-than-air flight.' },
    { title: 'The Panama Canal', era: 'Opened August 15, 1914', text: 'For centuries, ships traveling between the Atlantic and Pacific Oceans had to sail around the southern tip of South America, a long and dangerous voyage. A French company led by Ferdinand de Lesseps began digging a canal across Panama in the 1880s, but the effort collapsed in 1889 because of engineering problems, financial trouble, and thousands of deaths from tropical disease. In 1903, after Colombia rejected a treaty, Panama declared independence from Colombia with American support, and the new nation granted the United States control of a canal zone. American construction began in 1904. Early progress was slow until the Army doctor William Gorgas led a campaign against mosquitoes that spread yellow fever and malaria, greatly reducing disease. Engineers, led from 1907 by Colonel George Washington Goethals, chose a lock canal rather than a sea-level route. Workers excavated enormous amounts of earth, much of it from the Gaillard Cut. The canal opened on August 15, 1914, when the steamship Ancon made the first official transit. It shortened voyages between the oceans by thousands of miles and became one of the great engineering achievements of the twentieth century.' },
    { title: 'The Nineteenth Amendment', era: 'Ratified August 18, 1920', text: 'The campaign for women\'s right to vote in the United States lasted more than seventy years after the Seneca Falls Convention of 1848. Leaders such as Susan B. Anthony, Elizabeth Cady Stanton, Carrie Chapman Catt, and Alice Paul organized conventions, petitions, marches, and protests. Some states, especially in the West, granted women voting rights before the nation did; Wyoming Territory led the way in 1869. In 1917 and 1918, suffragists picketed the White House, and many were arrested and jailed, where some went on hunger strikes. During World War I, women\'s contributions to the war effort helped build support for their cause. In 1918, President Woodrow Wilson announced his support for a constitutional amendment. The House of Representatives passed it in 1918, and the Senate followed in June 1919. The amendment then went to the states for ratification. In August 1920, Tennessee became the thirty-sixth state to approve it, thanks in part to a young legislator named Harry Burn, who changed his vote after receiving a letter from his mother. The Nineteenth Amendment was certified on August 26, 1920, prohibiting the denial of the vote on account of sex.' },
    { title: 'The Stock Market Crash of 1929', era: 'October 1929', text: 'The 1920s, often called the Roaring Twenties, were a time of economic growth, new consumer goods, and rising stock prices. Many people bought stocks "on margin," paying only a fraction of the price and borrowing the rest, betting that prices would keep climbing. By the autumn of 1929, signs of weakness appeared in the economy. In late October, panic selling began. On October 24, known as Black Thursday, a wave of selling hit the market, and bankers briefly steadied prices by buying shares. The panic returned on October 28, Black Monday, and October 29, Black Tuesday, when a record number of shares changed hands and prices plunged. Investors who had borrowed money faced huge losses, and many banks that had invested depositors\' money in the market were weakened. The crash did not by itself cause the Great Depression, but it shook confidence and contributed to the downturn that followed. Over the next several years, thousands of banks failed, businesses closed, and unemployment rose to about twenty-five percent by 1933.' },
    { title: 'The Attack on Pearl Harbor', era: 'December 7, 1941', text: 'By 1941, Japan was at war in China and had expanded into French Indochina. The United States responded with economic sanctions, including cutting off oil exports to Japan. Negotiations failed to resolve the tensions, and Japanese leaders decided to strike the United States Pacific Fleet, much of which was based at Pearl Harbor in Hawaii. On the morning of Sunday, December 7, 1941, Japanese aircraft launched from six carriers attacked in two waves, beginning shortly before 8:00 a.m. The battleship Arizona exploded and sank, and several other battleships were sunk or damaged. About 2,400 Americans were killed, and more than 1,000 were wounded. Fortunately for the United States, its aircraft carriers were at sea and escaped the attack. The next day, President Franklin D. Roosevelt addressed Congress, calling December 7 "a date which will live in infamy," and asked for a declaration of war against Japan, which Congress approved with only one dissenting vote. Three days later, Germany and Italy declared war on the United States. The attack brought the United States fully into World War II.' },
    { title: 'D-Day: The Normandy Landings', era: 'June 6, 1944', text: 'After years of planning, the Allies prepared a massive invasion of Nazi-occupied France to open a second front in western Europe. The operation, code-named Overlord, was commanded by General Dwight D. Eisenhower. The Allies used deception to convince the Germans that the attack would come at Pas-de-Calais. The invasion was delayed one day because of bad weather, and Eisenhower gave the final order to proceed despite uncertain conditions. In the early hours of June 6, 1944, airborne troops landed behind the beaches, and at dawn thousands of ships carried troops toward five landing beaches code-named Utah, Omaha, Gold, Juno, and Sword. American forces landed at Utah and Omaha, British forces at Gold and Sword, and Canadian forces at Juno. Resistance was fiercest at Omaha, where German defenses and steep bluffs caused heavy casualties. By the end of the day, about 156,000 Allied troops had landed in Normandy. More than 4,000 Allied soldiers were killed on D-Day. The landings began the liberation of western Europe, and Paris was freed in August 1944.' },
    { title: 'The GI Bill', era: 'Signed June 22, 1944', text: 'As World War II continued, American leaders worried about how millions of returning veterans would fit back into the economy. After World War I, many veterans had struggled, and a 1932 protest by veterans in Washington, the Bonus Army, had ended badly. To avoid repeating those problems, Congress passed the Servicemen\'s Readjustment Act of 1944, popularly known as the GI Bill. President Franklin D. Roosevelt signed it on June 22, 1944. The law offered veterans money for college or vocational training, low-interest loans for homes, farms, and businesses backed by the government, and unemployment payments while they looked for work. Millions of veterans took advantage of the education benefits, and college enrollment surged. Many bought homes in growing suburbs. The GI Bill helped create a larger middle class and expanded access to higher education. However, the benefits were administered largely by states and local institutions, and many African American veterans, especially in the South, were denied equal access to colleges, job training, and home loans. Even so, the law transformed American society in the postwar decades.' },
    { title: 'Jackie Robinson Breaks the Color Barrier', era: 'April 15, 1947', text: 'For decades in the first half of the twentieth century, organized professional baseball in the United States was segregated, and African American players competed in the Negro Leagues. Branch Rickey, the general manager of the Brooklyn Dodgers, decided to challenge that barrier. He chose Jack Roosevelt Robinson, a talented athlete who had starred in four sports at UCLA and had served as an Army officer during World War II. Rickey believed Robinson had the skill and the temperament to withstand the abuse he would face. In 1946, Robinson played for the Dodgers\' minor league team in Montreal, where he led the International League in batting. On April 15, 1947, he took the field for the Brooklyn Dodgers at Ebbets Field, becoming the first African American to play in the modern major leagues. He endured insults from fans and even some players, but he kept his promise to Rickey not to fight back. Robinson batted .297 that season, led the league in stolen bases, and was named Rookie of the Year. He went on to win the Most Valuable Player award in 1949 and was inducted into the Hall of Fame in 1962.' },
    { title: 'Brown v. Board of Education', era: 'May 17, 1954', text: 'In 1896, the Supreme Court ruled in Plessy v. Ferguson that racial segregation was constitutional if facilities were "separate but equal." In practice, schools for African American children were usually far from equal. The NAACP and its Legal Defense Fund, with lawyers including Thurgood Marshall, brought a series of cases challenging segregation. Brown v. Board of Education combined suits from Kansas, South Carolina, Virginia, Delaware, and Washington, D.C. The case was named for Oliver Brown, whose daughter Linda had to travel past a nearby white school to attend a segregated school in Topeka, Kansas. The Court first heard arguments in 1952 and again in 1953, after Earl Warren became Chief Justice. On May 17, 1954, the Court ruled unanimously that segregation in public schools violated the Equal Protection Clause of the Fourteenth Amendment. Warren wrote that separate educational facilities are "inherently unequal." In 1955, the Court ordered schools to desegregate "with all deliberate speed." Resistance was strong in many places, and real integration often came slowly, but the decision became a landmark of the civil rights movement.' },
    { title: 'The Montgomery Bus Boycott', era: '1955–1956', text: 'In Montgomery, Alabama, city buses required African American passengers to pay at the front, then board again from the back, and to give up their seats to white passengers when the front filled. On December 1, 1955, Rosa Parks, a seamstress and secretary of the local NAACP chapter, was arrested after refusing to give up her seat to a white man. Her arrest sparked a protest that community leaders had been considering. The Women\'s Political Council, led by Jo Ann Robinson, helped organize a boycott, and local ministers formed the Montgomery Improvement Association, choosing a young pastor, Martin Luther King Jr., as its president. For 381 days, African American residents of Montgomery, who made up most of the bus riders, walked, carpooled, and organized rides rather than use the buses. They faced harassment, arrests, and violence, including the bombing of King\'s home. Meanwhile, a federal lawsuit challenged bus segregation. In November 1956, the Supreme Court affirmed a lower court ruling that segregation on buses was unconstitutional, and on December 20, 1956, Montgomery\'s buses were integrated. The boycott made King a national leader and showed the power of nonviolent mass protest.' },
    { title: 'Apollo 11 Lands on the Moon', era: 'July 20, 1969', text: 'In 1961, President John F. Kennedy told Congress that the United States should commit itself to landing a man on the Moon and returning him safely to Earth before the decade ended. The goal came during the Cold War space race, after the Soviet Union launched the first satellite and put the first human in orbit. NASA\'s Apollo program suffered a tragedy in 1967, when three astronauts died in a fire during a launch rehearsal. Later missions tested the spacecraft in Earth and lunar orbit, and Apollo 10 rehearsed the landing in May 1969. On July 16, 1969, Apollo 11 launched from Florida carrying Neil Armstrong, Buzz Aldrin, and Michael Collins. On July 20, Armstrong and Aldrin descended to the surface in the lunar module Eagle, while Collins remained in orbit in the command module. Armstrong radioed, "Houston, Tranquility Base here. The Eagle has landed." Several hours later, Armstrong stepped onto the Moon and said, "That\'s one small step for man, one giant leap for mankind." The astronauts collected samples, planted an American flag, and returned safely to Earth on July 24, 1969, fulfilling Kennedy\'s challenge.' },
    { title: 'The Fall of the Berlin Wall', era: 'November 9, 1989', text: 'After World War II, Germany was divided, and the city of Berlin, deep inside East Germany, was split between the communist East and the democratic West. Thousands of East Germans fled to the West through Berlin, and on August 13, 1961, East Germany began building a wall to stop them. For twenty-eight years, the Berlin Wall divided families and became a powerful symbol of the Cold War. In 1989, reforms in the Soviet Union under Mikhail Gorbachev and growing protests across Eastern Europe weakened communist governments. In the autumn, huge demonstrations filled East German cities such as Leipzig. On the evening of November 9, 1989, an East German official, Günter Schabowski, announced new travel rules and, when asked when they took effect, mistakenly said immediately. Thousands of East Berliners rushed to the border crossings, and overwhelmed guards opened the gates. Crowds climbed onto the wall, celebrated, and began chipping away at it. Germany was reunified on October 3, 1990. The fall of the wall marked a turning point toward the end of the Cold War.' }
  ];

  /* ---------------- Inspirational quotes: [quote, attribution] ---------------- */
  var QUOTES = [
    ["The only thing we have to fear is fear itself.", "Franklin D. Roosevelt, First Inaugural Address, 1933"],
    ["I am the master of my fate, I am the captain of my soul.", "William Ernest Henley, Invictus"],
    ["Well done is better than well said.", "Benjamin Franklin, Poor Richard's Almanack"],
    ["Lost time is never found again.", "Benjamin Franklin, Poor Richard's Almanack, 1748"],
    ["Either write something worth reading or do something worth writing.", "Benjamin Franklin, Poor Richard, 1738"],
    ["Genius is one percent inspiration and ninety-nine percent perspiration.", "Thomas A. Edison"],
    ["The journey of a thousand miles begins with one step.", "Lao Tzu, Tao Te Ching"],
    ["The impediment to action advances action. What stands in the way becomes the way.", "Marcus Aurelius, Meditations"],
    ["Waste no more time arguing about what a good man should be. Be one.", "Marcus Aurelius, Meditations"],
    ["We suffer more often in imagination than in reality.", "Seneca"],
    ["If there is no struggle, there is no progress.", "Frederick Douglass, 1857"],
    ["I would unite with anybody to do right and with nobody to do wrong.", "Frederick Douglass"],
    ["You may encounter many defeats, but you must not be defeated.", "Maya Angelou"],
    ["Try not to become a man of success. Rather become a man of value.", "Albert Einstein"],
    ["Life is like riding a bicycle. To keep your balance, you must keep moving.", "Albert Einstein, letter to his son Eduard, 1930"],
    ["Never, never, never give up.", "Winston Churchill, speech at Harrow School, 1941"],
    ["You gain strength, courage and confidence by every experience in which you really stop to look fear in the face.", "Eleanor Roosevelt, You Learn by Living, 1960"],
    ["Far and away the best prize that life offers is the chance to work hard at work worth doing.", "Theodore Roosevelt"],
    ["Nothing in life is to be feared, it is only to be understood. Now is the time to understand more, so that we may fear less.", "Marie Curie"],
    ["The way to get started is to quit talking and begin doing.", "Walt Disney"],
    ["Hitch your wagon to a star.", "Ralph Waldo Emerson"],
    ["I'm not afraid of storms, for I'm learning how to sail my ship.", "Amy March, in Louisa May Alcott's Little Women"],
    ["The best way out is always through.", "Robert Frost, A Servant to Servants"],
    ["Knowing is not enough; we must apply. Willing is not enough; we must do.", "Johann Wolfgang von Goethe"],
    ["Our doubts are traitors, and make us lose the good we oft might win, by fearing to attempt.", "William Shakespeare, Measure for Measure"],
    ["I can accept failure, everyone fails at something. But I can't accept not trying.", "Michael Jordan"],
    ["Don't watch the clock; do what it does. Keep going.", "Sam Levenson"],
    ["Optimism is the faith that leads to achievement. Nothing can be done without hope.", "Helen Keller, Optimism: An Essay, 1903"],
    ["Alone we can do so little; together we can do so much.", "Helen Keller"],
    ["Perseverance and spirit have done wonders in all ages.", "George Washington, letter to Philip Schuyler, 1775"],
    ["I learned that 100 percent of the shots you don't take don't go in the net.", "Wayne Gretzky"],
    ["Fall seven times, stand up eight.", "Japanese proverb"],
    ["What you do today can improve all your tomorrows.", "Ralph Marston, The Daily Motivator"],
    ["Our greatest glory is not in never falling, but in rising every time we fall.", "Oliver Goldsmith, The Citizen of the World, 1762"],
    ["Do what you can, with what you've got, where you are.", "Squire Bill Widener, quoted by Theodore Roosevelt, 1913"],
    ["With malice toward none, with charity for all, with firmness in the right as God gives us to see the right, let us strive on to finish the work we are in.", "Abraham Lincoln, Second Inaugural Address, 1865"],
    ["The arc of the moral universe is long, but it bends toward justice.", "Martin Luther King Jr."],
    ["Nothing great was ever achieved without enthusiasm.", "Ralph Waldo Emerson"],
    ["It is not the critic who counts; not the man who points out how the strong man stumbles, or where the doer of deeds could have done them better. The credit belongs to the man who is actually in the arena.", "Theodore Roosevelt, Citizenship in a Republic, 1910"],
  ];

  /* ---------------- Daily selection (deterministic by local date) ---------------- */
  var DAY_MS = 86400000;
  var PER_DAY = 5;

  function dayNumber(d) {
    d = d || new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
  }
  function dateKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function hash32(x) {
    x = (x | 0) + 0x9e3779b9;
    x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return (x ^ (x >>> 15)) >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* Seeded shuffle of 0..n-1. */
  function shuffled(n, cycle, salt) {
    var arr = [], i, j, t, r = rng(hash32(cycle * 7919 + salt));
    for (i = 0; i < n; i++) arr.push(i);
    for (i = n - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  /* Daily picks walk along one fixed shuffled ring of the whole bank, perDay items per day.
     An item therefore comes back only after ceil(n / perDay) days (or when the ring wraps). */
  function pickIndices(n, perDay, day, salt) {
    var perm = shuffled(n, 0, salt), out = [], start = day * perDay, k, pos;
    for (k = 0; k < perDay && k < n; k++) { pos = (((start + k) % n) + n) % n; out.push(perm[pos]); }
    return out;
  }

  function wordCount(text) { return String(text || '').trim().split(/\s+/).filter(Boolean).length; }

  /** Today's (or a given date's) reading set. */
  function contentFor(date) {
    var d = date || new Date();
    var day = dayNumber(d);
    var vocab = pickIndices(VOCAB.length, PER_DAY, day, 11).map(function (i) {
      return { word: VOCAB[i][0], pos: VOCAB[i][1], def: VOCAB[i][2], example: VOCAB[i][3] };
    });
    var h = HISTORY[pickIndices(HISTORY.length, 1, day, 23)[0]];
    var q = QUOTES[pickIndices(QUOTES.length, 1, day, 37)[0]];
    return {
      date: dateKey(d), day: day,
      vocab: vocab,
      history: { title: h.title, era: h.era, text: h.text, words: wordCount(h.text) },
      quote: { text: q[0], by: q[1] }
    };
  }

  /* ---------------- Cards + dwell ---------------- */
  var DWELL = { intro: 0, vocab: 4, historyMin: 15, historyMax: 45, quote: 6 };
  var dwellScale = 1;
  try {
    var qs = new URLSearchParams(global.location.search);
    var hname = global.location.hostname;
    if ((hname === 'localhost' || hname === '127.0.0.1') && qs.has('daddwell')) {
      var sc = Number(qs.get('daddwell'));
      if (isFinite(sc) && sc >= 0) dwellScale = sc;
    }
  } catch (e) {}

  function dwellFor(card) {
    var s = 0;
    if (card.kind === 'vocab') s = DWELL.vocab;
    else if (card.kind === 'history') s = Math.max(DWELL.historyMin, Math.min(DWELL.historyMax, Math.round(card.words / 10)));
    else if (card.kind === 'quote') s = DWELL.quote;
    return s * dwellScale;
  }

  function cards(content) {
    var out = [{ kind: 'intro' }];
    content.vocab.forEach(function (v, i) { out.push({ kind: 'vocab', i: i, v: v }); });
    out.push({ kind: 'history', h: content.history, words: content.history.words });
    out.push({ kind: 'quote', q: content.quote });
    return out;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------------- Session UI ---------------- */
  var S = null; // { root, hooks, content, list, step, readyAt, timer, done }

  function $(sel, root) { return (root || document).querySelector(sel); }

  function progress(profile) {
    if (!profile) return null;
    var key = S ? S.content.date : dateKey();
    if (!profile.dadRead || typeof profile.dadRead !== 'object' || profile.dadRead.date !== key) {
      profile.dadRead = { date: key, step: 0 };
    }
    if (typeof profile.dadRead.step !== 'number' || profile.dadRead.step < 0) profile.dadRead.step = 0;
    return profile.dadRead;
  }

  function saveProgress() {
    if (S && S.hooks && S.hooks.save) { try { S.hooks.save(); } catch (e) {} }
  }

  function stopTimer() { if (S && S.timer) { clearInterval(S.timer); S.timer = null; } }

  function stepDots(list, step) {
    var html = '<div class="dad-steps" aria-label="Reading progress">';
    for (var i = 1; i < list.length; i++) {
      var cls = i < step ? 'done' : (i === step ? 'cur' : '');
      var sec = list[i].kind;
      html += '<span class="dad-step dad-step-' + sec + ' ' + cls + '" title="' + sec + '"></span>';
    }
    return html + '</div>';
  }

  function sectionLabel(list, step) {
    var c = list[step];
    if (!c) return '';
    if (c.kind === 'vocab') return '📚 Vocabulary · word ' + (c.i + 1) + ' of 5';
    if (c.kind === 'history') return '🏛️ American History';
    if (c.kind === 'quote') return '✨ Inspiration';
    return '';
  }

  function dateLabel(content) {
    try { return new Date(content.day * DAY_MS).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }); }
    catch (e) { return content.date; }
  }

  function render() {
    if (!S) return;
    stopTimer();
    var root = S.root, list = S.list, step = S.step, c = S.content;
    var locked = S.hooks.isLocked ? S.hooks.isLocked() : true;
    var html = '';
    if (S.done) {
      html = '<div class="dad-card dad-done"><div class="dad-big">🎮</div><h3>Reading complete!</h3>' +
        '<p>' + (S.unlockedNow ? 'You earned <b>15 minutes</b> of play time.' : 'Nice reading! Your play time is still running.') + '</p>' +
        '<div class="dad-actions"><button type="button" class="btn btn-lg btn-primary" data-dad="blocks">⛏️ Block Quest</button>' +
        '<button type="button" class="btn btn-lg btn-flight" data-dad="flight">✈️ Space Fox Flyer</button>' +
        '<button type="button" class="btn btn-lg" data-dad="home">🏠 Home</button></div></div>';
    } else if (step === 0) {
      var pr = progress(S.hooks.getProfile());
      var resume = pr && pr.step > 0 && pr.step < list.length;
      html = '<div class="dad-card dad-intro"><div class="dad-kicker">' + esc(dateLabel(c)) + '</div>' +
        '<div class="dad-big">🦅</div><h3>Dad\'s Daily Reading</h3>' +
        '<p class="dad-lead">' + (locked ? 'Read today\'s three sections to unlock <b>15 minutes</b> of play.' : 'Today\'s reading. Your play time is still running.') + '</p>' +
        '<ol class="dad-list"><li>📚 <b>5 vocabulary words</b><span>definition, part of speech, example</span></li>' +
        '<li>🏛️ <b>American history</b><span>' + esc(c.history.title) + '</span></li>' +
        '<li>✨ <b>An inspirational quote</b></li></ol>' +
        '<div class="dad-actions"><button type="button" class="btn btn-lg btn-primary" data-dad="next">' + (resume ? 'Continue reading ▶' : 'Start reading ▶') + '</button></div></div>';
    } else {
      var card = list[step];
      var body = '';
      var btnLabel = 'Got it ✓';
      if (card.kind === 'vocab') {
        var v = card.v;
        body = '<div class="dad-word">' + esc(v.word) + '</div><div class="dad-pos">' + esc(v.pos) + '</div>' +
          '<p class="dad-def">' + esc(v.def) + '</p>' +
          '<p class="dad-example">“' + esc(v.example) + '”</p>';
      } else if (card.kind === 'history') {
        body = '<h3 class="dad-hist-title">' + esc(card.h.title) + '</h3><div class="dad-era">' + esc(card.h.era) + '</div>' +
          '<p class="dad-passage">' + esc(card.h.text) + '</p>';
        btnLabel = 'I read it ✓';
      } else {
        body = '<div class="dad-big dad-quote-mark">❝</div><blockquote class="dad-quote">' + esc(card.q.text) + '</blockquote>' +
          '<div class="dad-by">— ' + esc(card.q.by) + '</div>';
        btnLabel = 'I read it ✓';
      }
      html = '<div class="dad-card dad-' + card.kind + '">' + stepDots(list, step) +
        '<div class="dad-kicker">' + sectionLabel(list, step) + '</div>' + body +
        '<div class="dad-actions"><button type="button" class="btn btn-lg btn-primary dad-next" data-dad="next" disabled>' + btnLabel + '</button></div>' +
        '<p class="dad-hint" aria-live="polite"></p></div>';
    }
    root.innerHTML = html;
    bind();
    if (!S.done && step > 0) armDwell(list[step]);
    try { global.scrollTo(0, 0); } catch (e) {}
  }

  function armDwell(card) {
    var btn = $('.dad-next', S.root), hint = $('.dad-hint', S.root);
    var need = dwellFor(card);
    S.readyAt = Date.now() + need * 1000;
    function tick() {
      if (!S || !btn || !btn.isConnected) { stopTimer(); return; }
      var left = (S.readyAt - Date.now()) / 1000;
      if (left <= 0) {
        btn.disabled = false;
        btn.classList.add('ready');
        if (hint) hint.textContent = '';
        stopTimer();
      } else {
        btn.disabled = true;
        if (hint) hint.textContent = 'Take a moment to read… ' + Math.ceil(left) + 's';
      }
    }
    tick();
    if (btn.disabled) S.timer = setInterval(tick, 200);
  }

  function bind() {
    Array.prototype.forEach.call(S.root.querySelectorAll('[data-dad]'), function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-dad');
        if (global.KidsAudio && KidsAudio.click) KidsAudio.click();
        if (a === 'next') advance();
        else if (S.hooks.onGo) S.hooks.onGo(a);
      });
    });
  }

  function advance() {
    if (!S || S.done) return;
    if (S.step > 0 && Date.now() < S.readyAt) return; // dwell not finished
    var prof = S.hooks.getProfile();
    var pr = progress(prof);
    if (S.step === 0) {
      S.step = (pr.done || pr.step >= S.list.length) ? 1 : Math.max(1, pr.step || 1);
      if (!pr.step) pr.step = 1;
      saveProgress();
      render();
      return;
    }
    if (S.step >= S.list.length - 1) { finish(); return; }
    S.step += 1;
    pr.step = Math.max(pr.step || 0, S.step);
    saveProgress();
    render();
  }

  function finish() {
    var prof = S.hooks.getProfile();
    prof.dadRead = { date: S.content.date, step: S.list.length, done: true };
    S.done = true;
    S.unlockedNow = S.hooks.unlock ? !!S.hooks.unlock() : false;
    saveProgress();
    render();
    if (global.KidsAudio && KidsAudio.star) { try { KidsAudio.star(); } catch (e) {} }
  }

  /** Open the reading session. hooks: { getProfile, isLocked, unlock, save, onGo(where) } */
  function open(root, hooks) {
    stopTimer();
    S = { root: root, hooks: hooks || {}, content: contentFor(new Date()), list: null, step: 0, readyAt: 0, timer: null, done: false };
    S.list = cards(S.content);
    /* Finished today's reading but play time ran out again: start today's reading over. */
    var prof = S.hooks.getProfile ? S.hooks.getProfile() : null;
    if (prof && prof.dadRead && prof.dadRead.date === S.content.date && prof.dadRead.done && S.hooks.isLocked && S.hooks.isLocked()) {
      prof.dadRead = { date: S.content.date, step: 0 };
      saveProgress();
    }
    render();
  }
  function close() { stopTimer(); S = null; }
  /** Re-render (e.g. after the lock state changed elsewhere). */
  function refresh() { if (S) render(); }

  global.DadReading = {
    open: open, close: close, refresh: refresh, contentFor: contentFor, dateKey: dateKey, dayNumber: dayNumber,
    VOCAB: VOCAB, HISTORY: HISTORY, QUOTES: QUOTES, DWELL: DWELL,
    _test: {
      state: function () { return S ? { step: S.step, done: S.done, date: S.content.date, total: S.list.length, readyIn: Math.max(0, (S.readyAt - Date.now()) / 1000) } : null; },
      dwellScale: function () { return dwellScale; },
      counts: function () { return { vocab: VOCAB.length, history: HISTORY.length, quotes: QUOTES.length }; }
    }
  };
})(window);
