title: The interview, minute by minute
sum: One small task from the first sentence to the last question: what you say, what you draw, what you write, and when.
words: 45 minutes 45 minute interview how do i start begin first five minutes steps time plan object oriented design interview walkthrough example how to structure answer requirements classes flows code extend coat check
---
Most people do not fail because they know too little. They fail because they start typing at once, or because the time is over before the main thing works. A fixed plan solves both.

::lanes The plan for 45 minutes
x: 0, 5, 10, 15, 20, 25, 30, 35, 40, 45 min
lane You :: 0-1 ask:cool; 1-2 classes:cool; 2-3.6 draw, one flow:cool; 3.6-7.6 write the main code:ok; 7.6-9 changes:warm
mark 1: scope is agreed
mark 3.6: the drawing stands
::

We go through it once with a tiny task: **"Design the coat check of a theatre."** Guests hand in their coat, get a tag with a number, and get the coat back after the show.

## Minute 0 to 5: ask, and say what you leave out
The task is short on purpose. The interviewer wants to see your questions. Ask only what changes the design.

::seq Good questions are short and offer an answer
You | Interviewer
0>1: How many coats fit? A fixed number of hooks?
1>0: Yes, say 200 hooks
0>1: Can one guest bring several things?
1>0: Yes, but one tag for each thing
0>1: Does it cost money?
1>0: Not now, maybe later
0>1: Are there several workers at the counter?
1>0: Good point. Start with one
0+: I write this down and read it back once
::

::stack The agreement on the board
cols: We build | We leave out
{plain} Hand in a coat, get a tag | Paying
{plain} Give back the tag, get the coat | Lost tags
{plain} Say no when all hooks are full | Several workers (we talk about it at the end)
{plain} No tag works twice | Printing the tag
::

> tip: The magic sentence|"I will build these three things now, and leave paying and lost tags for the end. Is that fine?" It shows that you can choose, and it protects your time.

## Minute 5 to 10: find the classes
Read your own sentences and mark the **things** (nouns). Then ask for each one: does it have its own data or its own job?

::cells The nouns in the story
row Heard: guest, coat, hook, tag, counter
row Becomes: nothing:dim, Coat:ok, a number:warm, Tag:ok, CoatCheck:ok
note: The guest does nothing inside the program, so there is no class Guest.
::

- **Coat**: has a description. Yes.
- **Tag**: has a number and proves which coat is yours. Yes.
- **CoatCheck**: takes coats and gives them back. It knows which hooks are free. Yes.
- **Hook**: only a number from 1 to 200. No class needed. Say this out loud: *"A hook has no behaviour, so a number is enough."*

## Minute 10 to 18: draw
::uml The whole design: three classes
CoatCheck:hl@1,0 | - freeHooks: Queue<Integer> | - coats: Map<Tag, Coat> | + handIn(coat): Tag | + takeBack(tag): Coat
Coat@2,0 | - description: String
Tag@0,0 | - hook: int | - code: String
CoatCheck 1 o-- 0..200 Coat: keeps
CoatCheck ..> Tag: creates
::

Then draw **one** flow, the most important one. It shows mistakes in the class diagram early.

::useq Handing in a coat and getting it back
Guest:actor | check: CoatCheck
0>1: handIn(blue coat)
1>1: take a free hook
1>1: remember tag and coat
1-->0: tag 1
0>1: takeBack(tag 1)
1>1: remove the coat, free the hook
1-->0: blue coat
::

## Minute 18 to 38: write the main code
Begin with the small classes, then the main one. Speak while you write: *"The free hooks are a queue, so finding one is quick."*

```java
import java.util.*;

record Coat(String description) {}

record Tag(int hook, String code) {}

class CoatCheck {
    private final Deque<Integer> freeHooks = new ArrayDeque<>();
    private final Map<Tag, Coat> coats = new HashMap<>();

    CoatCheck(int hooks) {
        for (int i = 1; i <= hooks; i++) freeHooks.add(i);
    }

    Tag handIn(Coat coat) {
        if (freeHooks.isEmpty()) throw new IllegalStateException("all hooks are taken");
        int hook = freeHooks.poll();
        Tag tag = new Tag(hook, UUID.randomUUID().toString());
        coats.put(tag, coat);
        return tag;
    }

    Coat takeBack(Tag tag) {
        Coat coat = coats.remove(tag);
        if (coat == null) throw new IllegalArgumentException("this tag is not valid");
        freeHooks.add(tag.hook());
        return coat;
    }
}
```
```python
from collections import deque
from dataclasses import dataclass
from uuid import uuid4

@dataclass(frozen=True)
class Coat:
    description: str

@dataclass(frozen=True)
class Tag:
    hook: int
    code: str

class CoatCheck:
    def __init__(self, hooks: int) -> None:
        self._free_hooks = deque(range(1, hooks + 1))
        self._coats: dict[Tag, Coat] = {}

    def hand_in(self, coat: Coat) -> Tag:
        if not self._free_hooks:
            raise RuntimeError("all hooks are taken")
        tag = Tag(self._free_hooks.popleft(), str(uuid4()))
        self._coats[tag] = coat
        return tag

    def take_back(self, tag: Tag) -> Coat:
        if tag not in self._coats:
            raise ValueError("this tag is not valid")
        self._free_hooks.append(tag.hook)
        return self._coats.pop(tag)
```

Why does a tag have a secret `code` as well as the hook number? Without it, an old tag with number 1 would open the coat of the next guest who gets hook 1. Such a small thought is worth more than ten extra classes.

Now show that it works, with one good case and two bad ones:

```java
CoatCheck check = new CoatCheck(1);
Tag anna = check.handIn(new Coat("blue coat"));
System.out.println("hook " + anna.hook());
try {
    check.handIn(new Coat("red coat"));
} catch (IllegalStateException e) {
    System.out.println(e.getMessage());
}
System.out.println(check.takeBack(anna).description());
try {
    check.takeBack(anna);
} catch (IllegalArgumentException e) {
    System.out.println(e.getMessage());
}
```
```python
check = CoatCheck(1)
anna = check.hand_in(Coat("blue coat"))
print("hook", anna.hook)
try:
    check.hand_in(Coat("red coat"))
except RuntimeError as e:
    print(e)
print(check.take_back(anna).description)
try:
    check.take_back(anna)
except ValueError as e:
    print(e)
```
```text
hook 1
all hooks are taken
blue coat
this tag is not valid
```

## Minute 38 to 45: "What if ...?"
Now the interviewer changes something. This is not a trap. It is the moment where a good design earns its points.

::stack Three typical changes, and where they land
cols: What if ... | What changes | What stays
{good} each coat costs 2 dollars? | A new class `PriceRule`, asked in `handIn` | Coat, Tag, the hooks
{good} big bags need a big shelf? | One queue of free places for each size | The two methods, the tag
{warm} two workers use it at once? | A lock around the two methods | All classes
::

::lanes Why two workers need a lock: both take the last hook
x: 1, 2, 3, 4, 5
lane Worker 1 :: 0-1 one hook free?; 2-3 take hook 200:hot
lane Worker 2 :: 1-2 one hook free?; 3-4 take hook 200:hot
mark 4: nothing left, crash
::

With a lock, checking and taking become one step that nobody can interrupt. More on that in [locks](locks.html).

## What the interviewer writes down
::stack The same candidate, two possible notes
cols: Moment | Strong | Weak
{plain} Start | Asked four short questions, named the limits | Started to type after ten seconds
{plain} Classes | "A hook needs no class, it has no behaviour" | Made eleven classes to look busy
{plain} Talking | Said each choice and one other possibility | Silent for ten minutes
{plain} Code | Main path works, two bad cases shown | Half of everything, nothing works
{plain} Changes | Showed which class changes | Started again from the beginning
::

> warn: Two traps with time|Do not spend 15 minutes on questions, and do not polish the class diagram. If the clock says 20 and there is no code yet, say: "I start with the main class now, we can refine the drawing later."

## The official words
| They say | It means |
| **Functional requirements** | What the program must do: take a coat, give it back |
| **Happy path** | The normal way, when nothing goes wrong |
| **Edge case** | A rare case that must work too, such as full hooks |
| **Entity** | A thing in the story with its own data, such as a coat |
| **Trade-off** | Each choice wins something and costs something. Say both |
| **Thread-safe** | Right also when two workers use it at the same moment |

!! Let me first agree on what we build: these three things now, those two later. Is that fine?
!! A hook has no behaviour of its own, so I use a number and not a class.
!! The main path works. Now I would look at two people at the same time, and at the next change you have in mind.

?? How do you split 45 minutes?
About 5 for questions, 5 for the classes, 8 for the drawing, 20 for code, and 7 for changes and threads.
?? Why say out loud what you leave out?
It protects your time, and the interviewer can still tell you if something left out matters to them.
?? How do you decide if a noun becomes a class?
If it has its own data with rules, or its own job. If it is only a number or a name, a simple value is enough.
?? Why does the tag need a secret code and not only the hook number?
The hook is used again by the next guest. An old tag with the same number would then open the wrong coat.
?? The clock says 20 minutes and you have no code. What do you do?
Say it, and start with the main class. A small part that works is worth more than a perfect drawing.
