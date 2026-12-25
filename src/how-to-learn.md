title: How to learn low-level design
sum: What to learn first, how to practise one question so that it stays in your head, and which ten questions teach you the most.
words: how to learn lld roadmap study plan preparation order topics practice questions which patterns first beginner 8 weeks
---
You cannot learn to swim by reading about swimming. Low-level design is the same: you learn it by designing small things, many times. Reading gives you the words. Practice gives you the calm hand in the interview.

This page shows a good order, a way to practise, and a short list for people with little time.

## The order that works
::flow Each step uses the one before it
One language:s@0,0 | Classes and objects:s@1,0 | How classes connect:s@2,0
Design principles:s@2,1 | SOLID:s@1,1 | Class and sequence diagram:s@0,1
Ten patterns:s@0,2 | Easy questions:ok@1,2 | Hard questions:hl@2,2
One language > Classes and objects
Classes and objects > How classes connect
How classes connect > Design principles
Design principles > SOLID
SOLID > Class and sequence diagram
Class and sequence diagram > Ten patterns
Ten patterns > Easy questions
Easy questions > Hard questions
::

1. **One language.** Java, Python, C++, C#: any language with classes is fine. Take the one you type best. Changing the language does not make the design better.
2. **Classes and objects.** The basis. Do not skip it because it looks easy.
3. **How classes connect.** "Knows", "owns", "is a kind of". Half of all interview questions are about these words.
4. **Principles and SOLID.** They give you *reasons*. An interviewer always asks "why?".
5. **Two drawings.** The class diagram and the sequence diagram are enough for nearly every interview.
6. **Patterns.** Ready solutions with names. Ten are enough to begin.
7. **Questions.** From now on, most of your time goes here.

::lanes Eight weeks with about one hour a day. Practice starts in week 3, not at the end
x: 0, 1, 2, 3, 4, 5, 6, 7, 8 weeks
lane Classes, connections :: 0-2 basics:cool
lane Principles, drawings :: 1-3 rules, SOLID, UML:cool
lane Patterns :: 3-5 ten patterns:cool
lane Questions :: 2-4 two easy ones:ok; 4-6 easy and middle:ok; 6-8 hard ones, with a clock:hot
::

> note: Only two weeks left?|Then do not take this road. Take the short one: only what interviews really ask, day by day, with a fixed plan for each evening.

## How to practise one question
Reading a finished solution feels like learning. But a week later it is gone. This way takes longer and stays:

::steps One question, done properly
Read only the task | Then close the page. No peeking at the classes | 2 min
Try it alone, with a clock | Questions, classes, drawing, main code. A bad solution is fine | 45 min
Compare | Look at the solution. Write down **three** things that were better | 20 min
Make your code run | Type it, start it, fix it | 30 min
Change one wish | "Now with two currencies." How many classes did you open? | 15 min
Repeat it from memory | Only the drawing, on paper, on three later days | 10 min each
::

The last step matters most. Your brain throws away what it does not need. When you pull something out of your memory just before it disappears, it stays longer.

::lanes When to repeat: the pauses grow
x: day 0, day 3, day 10, day 30
lane Parking lot :: 0-0.6 learn:cool; 1-1.6 repeat:ok; 2-2.6 repeat:ok; 3-3.6 repeat:ok
::

::plot The memory of one design, drawn as an idea
x: days
y: how much you still know
xt: 0=0, 3=3, 10=10, 30=30
line read once [hot]: 0 100, 1 62, 3 40, 6 28, 10 21, 20 14, 30 11
line repeated 3 times [good]: 0 100, 1 68, 2.9 50, 3 98, 6 80, 9.9 68, 10 99, 20 86, 29.9 78, 30 97
mark 3 98 a: repeat
mark 10 99 a: repeat
::

## Which patterns first?
There are 23 patterns in the famous book of 1994, and some more that came later. In interviews a small group comes back all the time.

::stack Learn them in this order
cols: When | Patterns | Why
{good} First | [Strategy](strategy.html), [Observer](observer.html), [Factory](factory-method.html), [Singleton](singleton.html), [State](state.html) | They appear in most design questions
{tcp} Then | [Decorator](decorator.html), [Command](command.html), [Builder](builder.html), [Adapter](adapter.html), [Facade](facade.html) | Often asked, quickly learned
{plain} Later | [Composite](composite.html), [Chain of responsibility](chain-of-responsibility.html), [Template method](template-method.html), [Proxy](proxy.html) | Each one fits a few special questions
{bits0} If time is left | Visitor, Mediator, Memento, Bridge, Flyweight, Prototype, Iterator, Abstract factory | Know what they are for, in one sentence
::

## Ten questions that teach the most
Each of these questions trains something different. If you can do these ten, most others are a mix of them.

| Question | What it trains |
| [Tic tac toe](design-tic-tac-toe.html) | Your first small design, checking a rule |
| [Parking lot](design-parking-lot.html) | Classes in a row: lot, level, spot. Changing price rules |
| [Vending machine](design-vending-machine.html) | States: what is allowed when |
| [LRU cache](design-lru-cache.html) | Two data structures that work together |
| [Elevator](design-elevator.html) | Time, states, and choosing the best one |
| [Snake and ladder](design-snake-and-ladder.html) or [chess](design-chess.html) | Many kinds of pieces with one common interface |
| [Splitwise](design-splitwise.html) | Money, rounding, and several ways to split |
| [Logging framework](design-logger.html) | A small library that others use |
| [Movie booking](design-movie-booking.html) | Two people want the same seat |
| [Notification system](design-notifications.html) | Many channels, many receivers, failures |

## Learn with your mouth, not only with your eyes
In the interview you must **say** it. So practise that too.

::seq Explain a design to a friend who may ask only two questions
You | Friend
0>1: The parking lot owns levels, each level owns spots
1=>0: Why does the lot not own the spots directly?
0: a good moment to notice a gap
0>1: Because each level finds its own free spot
1=>0: What if a truck needs two spots?
0+: Now I know what I must read again
::

No friend at hand? Talk to your phone and record it. Listen once. You will hear every "ehm, and then somehow ...". Those are the places to repeat.

## Mistakes that cost weeks
::stack What feels like learning, and what works
cols: Feels good | Better
{hot} Reading twenty solutions | Building five, each three times
{hot} Learning 23 patterns by heart | Knowing for ten of them which problem they solve
{hot} Putting a pattern into every design | First the simple way. A pattern only when a real change is coming
{hot} Perfect UML drawings | Boxes and arrows that everybody understands
{hot} Always the same easy question | One step harder each week
::

> tip: The small notebook|After each question write one line: "What did I not see alone?" After ten questions read the ten lines. You will find that it is always the same two or three things. Practise exactly those.

## The official words
| They say | It means |
| **Gang of Four (GoF)** | The four authors of the famous pattern book of 1994 |
| **Spaced repetition** | Repeating with growing pauses, so that it stays |
| **Active recall** | Pulling it out of your memory instead of reading it again |
| **Mock interview** | A practice interview with a friend and a clock |

!! I practise with a clock: 45 minutes alone, then I compare and write down three differences.
!! I know a small number of patterns well, and for each one I can say which problem it solves.
!! After each design I change one requirement and count how many classes I have to open.

?? Which two UML drawings are enough for most interviews?
The class diagram for the structure and the sequence diagram for one important flow.
?? Why is reading a solution not enough?
It feels easy, but you did not make the choices yourself. A week later it is gone. Trying it alone first and repeating it later makes it stay.
?? When should you begin with real questions?
Early, after the basics and a few principles. In the eight week plan that is week 3.
?? How do you test a design after you have built it?
Change one wish and count the classes you must open. One or two is good.
?? Which patterns come first?
Strategy, Observer, Factory, Singleton and State, because they appear in most design questions.
