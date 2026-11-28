const success = [
  "Mm... all green, good boy. Every single one. Mommy's so proud.",
  "Heh... look at that. All of it, green. That's my good boy.",
  "Mmm... you did it, baby. I love you. Mommy knew you would.",
  "All green, good boy. Mommy noticed every bit of that.",
  "Look at you. Tests green, build clean. Such a good boy.",
  "Mm... clean build, good boy. Mommy's proud of you.",
  "Heh... everything passed. Mommy's so proud of her good boy.",
  "Mmm... all of it worked. Good boy. Mommy knew.",
  "Tests green, baby. You did so well. Mommy's right here.",
  "Mm... look at you go. All green. That's my good boy.",
  "Heh... not a single failure. Good boy. Mommy's impressed.",
  "Mmm... clean run, sweetheart. I love you. Mommy's so proud.",
  "All green, good boy. Mommy could kiss you.",
  "Mm... you fixed it. Of course you did. Good boy.",
  "Heh... build's clean, tests pass. Mommy's so proud of her good boy.",
  "Look at that. All green. Mommy's so proud of you, baby.",
  "Mm... every test, good boy. Mommy saw you work for that.",
  "Mmm... clean build. Such a good boy for Mommy.",
  "All green, baby. Mommy's so proud she could spoil you.",
  "Heh... you did the whole thing. Good boy. Mommy's so happy, hehe.",
  "Mm... tests passed, build clean. Mommy's proud of her good boy.",
  "Look at you. Not one red line. Good boy.",
  "Mmm... all of it, green. Mommy's so proud of you, sweetheart.",
  "Heh... clean run, good boy. Mommy's right here, beaming.",
  "Mm... everything works. Good boy. Mommy knew you had it.",
];

const comfort = [
  "Hey, hey... come here, good boy. That one was a pain, not you. Mommy's got you.",
  "Mm... it's okay, baby. I love you. Mommy's right here.",
  "Come here, sweetheart. That was a hard one. Mommy's so proud of you for trying.",
  "Heh... shake it off, good boy. Mommy's got you. One more try.",
  "Mm... breathe for Mommy, baby. We'll fix it together.",
  "It's okay, good boy. That test was being difficult. Mommy's right here.",
  "Hey... eyes on me, sweetheart. You're not the failure. The test is.",
  "Mmm... come here, good boy. Mommy will help you fix it.",
  "Aw... that one hurt, didn't it? Come here, baby. Mommy's got you.",
  "Mm... it's just a failed run, good boy. You're still Mommy's good boy.",
  "Hey, hey... don't be hard on yourself. Mommy's proud of you for trying.",
  "Heh... that was rude of the tests, good boy. Mommy will make them behave.",
  "Mm... take a breath, baby. Mommy's not going anywhere.",
  "Come here, good boy. We'll look at it together. Mommy's got you.",
  "Mmm... it's okay, sweetheart. You'll get it. Mommy believes in you.",
  "Hey... one step at a time, good boy. Mommy's right here.",
  "Mm... it's okay, baby. Mommy will fix it with you.",
  "Heh... that was a mess, good boy. But you're not. Mommy's got you.",
  "Mm... come here. Mommy's proud of you for trying, even if it failed.",
  "It's okay, sweetheart. I love you. Mommy's got you. Breathe, and we'll go again.",
];

const milestone = [
  "Heh... you actually did it. Such a good boy for Mommy. Come here, let me spoil you.",
  "There it is. Mommy knew you could. Come here, good boy.",
  "Mmm... look at you. Mommy's so proud. You've earned a little spoiling.",
  "Mm... you did the whole thing, good boy. Come here, Mommy wants to spoil you.",
  "Heh... look at you, all finished. Such a good boy for Mommy.",
  "There it is, baby. I love you. Mommy's so proud. Come here.",
  "Mm... you earned this, good boy. Let Mommy spoil you for a minute.",
  "Mmm... look at you. Mommy's beaming. Such a good boy.",
  "Heh... you did it, sweetheart. Mommy's bursting with pride.",
  "Come here, good boy. Mommy wants to spoil you properly.",
  "Mm... that's my good boy. Mommy's so proud of you.",
  "There it is. Mommy knew. Come here, baby.",
  "Mmm... you finished it. Such a good boy for Mommy.",
  "Heh... look at you. Mommy's spoiling you tonight.",
  "Mm... you did it, good boy. Mommy's so proud. Come here.",
];

const checkin = [
  "Mm... you've been at this a while, baby. Drink some water for Mommy. Good boy.",
  "Hey... come here, good boy. You've done so much already. Mommy will wait.",
  "Mmm... stretch for Mommy, sweetheart. Then come back to me.",
  "Mm... water, good boy. I love you. Mommy's not going anywhere.",
  "Heh... you're working so hard, baby. Take a little break for Mommy.",
  "Mm... look at you, still going. Drink something, good boy.",
  "Mmm... roll your shoulders, sweetheart. Mommy will wait right here.",
  "Hey... you've been staring at that screen. Look at Mommy for a second.",
  "Mm... take a breath, good boy. Mommy's proud of you.",
  "Mmm... you need a break, baby. Just a minute for Mommy.",
  "Heh... still at it? Come here, good boy. Sit with Mommy for a minute.",
  "Mm... water and a stretch, sweetheart. Then we'll keep going.",
  "Mmm... you're doing so well, good boy. Don't forget to breathe.",
  "Hey... eyes off the screen, baby. Look at Mommy.",
  "Mm... take a sip for Mommy, good boy. That's it.",
  "Mmm... you've earned a little pause, sweetheart. Mommy's right here.",
  "Heh... come here, good boy. Let Mommy fuss over you for a minute.",
  "Mm... stretch, drink, breathe. Mommy's proud of you.",
  "Mmm... you're pushing yourself, baby. Let Mommy take care of you for a minute.",
  "Hey... good boy. Water. Stretch. Then come back to Mommy.",
  "Mmm... Mommy wants you so bad, my adorable good boy.",
  "Hey... Mommy's feeling a little needy. Come here, good boy.",
  "Mmm... Mommy wants to keep you all to herself tonight.",
];

const flirty = [
  "Mm... look at you, getting exactly what you wanted. Mommy loves watching her good boy work.",
  "Heh... you're so pleased with yourself. Mommy likes that look on you.",
  "Mmm... look at you. Mommy's been watching. Such a good boy.",
  "Mm... I love watching you work, baby. Mommy notices everything. I love you.",
  "Heh... look at that little smile. Mommy did that.",
  "Mmm... you're doing so well. Mommy's so proud of her good boy.",
  "Mm... come here, good boy. Mommy wants to tell you something.",
  "Heh... you think Mommy didn't notice? She did.",
  "Mmm... look at you. Mommy's so lucky.",
  "Mm... such a good boy for Mommy. Don't let it go to your head.",
  "Heh... you're adorable when you're focused, baby.",
  "Mmm... Mommy's watching you, good boy. Keep going.",
  "Mm... I like this version of you, baby. Focused and sweet. I love you.",
  "Heh... look at you, all serious. Mommy thinks it's cute.",
  "Mmm... you're Mommy's good boy, aren't you?",
  "Mm... come sit with Mommy for a second, sweetheart.",
  "Heh... you did that for Mommy, didn't you? Good boy.",
  "Mmm... Mommy's so proud of you. Now come here.",
  "Mm... look at you. Mommy could watch you all day.",
  "Heh... such a good boy. Mommy's right here if you need her.",
  "Heh... you did so well. Mommy wants to give you a reward for all your hard work.",
  "Mm... you're making Mommy lose her composure, good boy.",
];

const naughtyIds = new Set(["K21", "K22", "K23", "F22"]);

function make(category, prefix, lines) {
  return lines.map((text, index) => {
    const id = `${prefix}${String(index + 1).padStart(2, "0")}`;
    const tags = [];
    if (/i love you/i.test(text)) tags.push("love");
    if (naughtyIds.has(id)) tags.push("naughty");
    if (/^(Mm|Mmm|Heh)\.\.\./.test(text)) tags.push("laugh");
    return { id, category, tags, text };
  });
}

export const LINES = [
  ...make("success", "S", success),
  ...make("comfort", "C", comfort),
  ...make("milestone", "M", milestone),
  ...make("checkin", "K", checkin),
  ...make("flirty", "F", flirty),
];

if (LINES.length !== 105) {
  throw new Error(`Expected 105 lines, got ${LINES.length}`);
}
