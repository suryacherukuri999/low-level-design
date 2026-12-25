title: 15 design patterns in short
sum: The patterns that interviews ask for. For each one: the problem, the idea in one sentence, and a small picture.
words: design patterns cheat sheet summary overview singleton builder factory adapter facade proxy decorator composite strategy observer state command iterator template method chain of responsibility which pattern when gang of four
---
A **design pattern** is a well-known solution for a problem that many programmers have again and again. It is not finished code. It is an idea with a name, and you write it with your own classes. The names help you talk: "Here I use a Strategy" says in five words what would take five minutes to explain.

> ex: Knots|A sailor knows ten knots. Nobody invents a new knot in a storm. They know: this knot is for a loop that must not slip, that one is for tying two ropes together. Patterns are knots for programs.

::stack Three families
cols: Family | The question it answers | In this overview
{app} Creational | Who makes the object, and how? | Singleton, Builder, Factory method
{tcp} Structural | How do I put objects together? | Adapter, Facade, Proxy, Decorator, Composite
{ip} Behavioural | How do objects work together? | Strategy, Observer, State, Command, Iterator, Template method, Chain of responsibility
::

## Making objects
### 1. Singleton: there is only one
**Problem:** a bakery has one machine that gives out waiting numbers. With two machines, two people would both have number 7. **Idea:** the class makes sure that there is one object, and gives everybody the same one. → [Singleton](singleton.html)

::flow Three counters, one number machine
Counter 1:s@0,0 | Counter 2:s@0,1 | Counter 3:s@0,2
The one number machine:hl@1,1
Counter 1 > The one number machine
Counter 2 > The one number machine
Counter 3 > The one number machine
::

### 2. Builder: step by step
**Problem:** an email has a receiver and a text, but also ten things that *may* be there: copy, files, a time. A constructor with twelve values is unreadable. **Idea:** collect the parts one by one with clear names, and build at the end. → [Builder](builder.html)

::cells Only the parts you need
row Steps: to Anna, subject, text, file, build():ok
note: The finished email never changes again
::

### 3. Factory method: somebody else decides which class
**Problem:** a ticket machine is used in two cities, and each city has its own kind of ticket. **Idea:** the machine calls "create a ticket", and each city version of the machine answers with its own class. → [Factory method](factory-method.html)

::uml Each city machine makes its own ticket
abstract TicketMachine:hl@0.5,0 | + sell() | # createTicket(): Ticket *
CityA@0,1 | # createTicket()
CityB@1,1 | # createTicket()
CityA --|> TicketMachine
CityB --|> TicketMachine
::

## Putting objects together
### 4. Adapter: a plug for the wrong socket
**Problem:** your program wants degrees Celsius. The thermometer you bought only speaks Fahrenheit. **Idea:** a small class in between translates. → [Adapter](adapter.html)

::flow The adapter translates both ways
Heating program:s@0,0 | Adapter:hl@1,0 | Old thermometer:x@2,0
Heating program > Adapter: how many °C?
Adapter > Old thermometer: how many °F?
::

### 5. Facade: one simple button
**Problem:** to publish a video, many things must happen in the right order. **Idea:** one class offers one simple method and does the rest behind it. → [Facade](facade.html)

::flow One call in front, the helpers behind
You:c@0,1 | VideoPublisher:hl@1,1
Convert:s@2,0 | Make a small picture:s@2,1 | Write subtitles:s@2,2
You > VideoPublisher: publish()
VideoPublisher > Convert
VideoPublisher > Make a small picture
VideoPublisher > Write subtitles
::

### 6. Proxy: somebody stands in front
**Problem:** loading a piece of a map takes a second, and everybody wants the same pieces. **Idea:** an object with the same methods stands in front. It remembers, checks or waits, and only asks the real one if needed. → [Proxy](proxy.html)

::seq The proxy looks the same as the real thing
App | Proxy | Map server
0>1: piece 12
1>2: piece 12
2>1: picture || slow, one second
1>0: picture
0>1: piece 12 again
1+>0: picture, from memory
::

### 7. Decorator: wrap it to add something
**Problem:** some messages should be written into a log, some should be tried again, some both. **Idea:** wrap the sender in another sender that adds one thing. Wrap again to add more. → [Decorator](decorator.html)

::wrap Each layer adds one thing and passes the call on
Sender | send:good
With retry | try again:tcp, send:good
With log and retry | write log:app, try again:tcp, send:good
::

### 8. Composite: a box in a box
**Problem:** you move house. A box holds books, and also smaller boxes. How heavy is it? **Idea:** a single thing and a group of things answer the same question. The group simply asks its parts. → [Composite](composite.html)

::tree How heavy? Each box asks what is inside
Big box, 9 kg*
  Lamp, 2 kg
  Small box, 7 kg*
    Books, 6 kg
    Cup, 1 kg
::

## Working together
### 9. Strategy: choose the rule while it runs
**Problem:** a list of hotels can be sorted by price, by distance or by stars, and new wishes will come. **Idea:** put each rule into its own class. The list only knows "a rule". → [Strategy](strategy.html)

::uml Change the rule, not the list
HotelList@0,0 | - rule: Ranking
interface Ranking:hl@1,0 | + score(hotel): int
Cheapest@0,1 | Nearest@1,1 | BestRated@2,1
HotelList --> Ranking
Cheapest ..|> Ranking
Nearest ..|> Ranking
BestRated ..|> Ranking
::

### 10. Observer: tell me when something happens
**Problem:** when the earth of a plant is dry, the phone should ring and the water should start. The sensor should not know both. **Idea:** whoever is interested signs up. The sensor tells everybody on its list. → [Observer](observer.html)

::seq One event, all who signed up hear it
Sensor | Phone alarm | Water pump
1>0: tell me, please
2>0: me too
0!: earth is dry
0=>1: dry!
0=>2: dry!
::

### 11. State: the same button does different things
**Problem:** the start button of a washing machine means "start" when it is empty, "pause" when it runs, and "go on" when it is paused. **Idea:** one class for each state, and each class knows what the button does now. → [State](state.html)

::state The button depends on the state
Idle@0,0 | Washing:hl@1,0 | Paused@2,0
Idle > Washing: button
Washing > Paused: button
Paused > Washing: button
Washing > Idle: finished
::

### 12. Command: an order on paper
**Problem:** a drawing robot should be able to undo its steps. A method call is gone after it ran. **Idea:** make an object out of each order. Objects can be kept in a list, repeated and undone. → [Command](command.html)

::cells Orders on a pile: undo takes the top one back
row Done: forward 10, turn left, forward 5:hot
ptr 2: undo starts here
::

### 13. Template method: same order, different steps
**Problem:** every nightly backup locks, copies, checks and unlocks. Only the copying is different. **Idea:** the parent fixes the order, the children fill in one step. → [Template method](template-method.html)

::steps The order is fixed, only step 2 changes
Lock | The same for all
Copy | **Files:** copy folders. **Database:** write a dump | differs
Check | The same for all
Unlock | The same for all
::

### 14. Iterator: give me the next one
**Problem:** you want to walk through working days, and do not want to think about weekends. **Idea:** an object that answers only two questions: is there another one, and which one is next? → [Iterator](iterator.html)

::cells The iterator jumps over the weekend
row Days: Thu:ok, Fri:ok, Sat:dim, Sun:dim, Mon:ok, Tue:ok
ptr 4: next() after Friday
::

### 15. Chain of responsibility: one after the other
**Problem:** a new comment must pass several checks: length, bad words, too many links. **Idea:** the checks stand in a row. Each one may stop it or pass it on. → [Chain of responsibility](chain-of-responsibility.html)

::flow Every check can say stop
Comment:c@0,0 | Too long?:s@1,0 | Bad words?:s@2,0 | Too many links?:s@3,0
Published:ok@3,1
Comment > Too long?
Too long? > Bad words?
Bad words? > Too many links?
Too many links? +> Published
::

## Which one do I need?
| You hear in the task | Think of |
| "Different ways to calculate, may change later" | Strategy |
| "When this happens, others must know" | Observer |
| "What is allowed depends on what happened before" | State |
| "Undo", "repeat", "do it later" | Command |
| "Many optional settings" | Builder |
| "Create this kind or that kind" | Factory |
| "Exactly one for the whole program" | Singleton, but think twice |
| "We must use an old or foreign library" | Adapter |
| "Too many steps for the caller" | Facade |
| "Extras that can be combined" | Decorator |
| "Things that contain things" | Composite |
| "Check, then the next check" | Chain of responsibility |

> warn: The most common mistake|Looking for a place to put a pattern. Do it the other way round: first the simple solution, then ask what will change. If something will change, the pattern is worth it.

## The official words
| They say | It means |
| **Gang of Four (GoF)** | The four authors of the pattern book of 1994, with 23 patterns |
| **Intent** | The one sentence that says what a pattern is for |
| **Wrapper** | A class around another object: adapter, decorator, proxy |
| **Publish-subscribe** | The observer idea with a third part in the middle |
| **Overengineering** | More classes and patterns than the task needs |

!! I do not start with a pattern. I start with what is likely to change, and hide exactly that behind an interface.
!! Strategy and State look the same in a drawing. In Strategy the caller chooses the rule. In State the object changes by itself.
!! Decorator, Proxy and Adapter all wrap another object. The decorator adds something, the proxy controls the way to it, the adapter changes the shape of the plug.

?? What are the three families of patterns?
Creational (making objects), structural (putting them together) and behavioural (how they work together).
?? A task says: "Users should get an email or a push message when an order changes." Which pattern?
Observer: whoever is interested signs up, and the order tells everybody on the list.
?? Which pattern helps with undo?
Command: every action is an object that can also take itself back.
?? What is the difference between a facade and an adapter?
A facade makes many things simpler to use. An adapter makes one thing fit that has the wrong shape.
?? Why is Singleton "think twice"?
It is a global object: everybody can use it without saying so, which makes testing and changing harder.
