title: What low-level design is
sum: High-level design decides which big parts a system has. Low-level design decides what one part looks like inside: its classes, what each class does, and how they talk.
words: low level design lld hld high level design ood object oriented design difference class diagram what is meaning roadmap start beginner
---
When you build software, you decide twice. First comes the big picture: which servers, which database, who talks to whom over the network. Then comes the inside of one program: which classes it has, what each class does, and who calls whom. This second step is **low-level design**, in short **LLD**. Another name for it is **object-oriented design (OOD)**.

> ex: A new house|The town map shows where the house, the road and the school stand. That is high-level. The floor plan shows the rooms, the doors, and on which wall the socket is. That is low-level. The person who puts in the socket needs the floor plan, not the town map.

## Two zoom levels of the same app
Take a small app: guests of a café book a table with their phone. From far away it looks like this.

::flow High-level design: big parts and the network between them
Guest's phone:c@0,0 | Booking program:hl@1,0 | Database:db@2,0
Email service:x@1,1
Guest's phone > Booking program: book table 4
Booking program > Database: save
Booking program ~> Email service: send mail
::

Now go inside the red box. It is one program, and it is made of classes. A **class** is a small building block of code that keeps some data together with the actions on that data.

::uml Low-level design: the classes inside the booking program
BookingDesk:hl@1,0 | - tables: List<Table> | - notifier: Notifier | + book(guest, seats, hour): Booking | + cancel(booking)
Table@2,0 | - number: int | - seats: int | + isFree(hour): boolean
Booking@1,1 | - guest: Guest | - table: Table | - hour: int
Guest@0,1 | - name: String | - email: String
interface Notifier@0,0 | + tell(guest, text)
BookingDesk 1 *-- * Table
BookingDesk --> Notifier: tells guests
BookingDesk ..> Booking: creates
Booking --> Guest: for
Booking --> Table: at
::

Do not worry about the lines and signs yet. You learn to read them [a little later](reading-class-diagrams.html).

::stack The two kinds of design next to each other
cols: | High-level design | Low-level design
{plain} The question | Which parts does the system need? | Which classes does this part need?
{plain} You talk about | Servers, databases, queues, caches | Classes, methods, interfaces, patterns
{plain} You worry about | Many users, machines that fail | Code that is easy to read and change
{plain} The drawing | Boxes with a network between them | A class diagram
{plain} Typical task | "Design YouTube" | "Design a parking lot"
::

## What does a finished low-level design contain?
::steps From an idea to code, always in this order
What it must do | Three to six short sentences. This is the contract | requirements
The classes | One box for each thing or job in the story | who
Fields and methods | What each class knows, and what it can do | what
The lines | Which class knows, owns or uses which other class | with whom
The important flows | What happens step by step when a guest books | in what order
The code | Interfaces first, then the classes | the proof
::

## Why not just start typing?
A program that is only used once needs no design. But most programs live for years, and wishes keep coming. Look at what one wish does to two versions of the café program. The wish: *"Please tell guests by text message, not only by email."*

::uml Without a design: everything sits in one class, so every wish opens this class
CafeApp:bad@0,0 | - tables: int[] | - names: List<String> | - mailServer: String | + bookTable() | ! + sendEmail() | + checkFreeTables() | + saveToFile() | + printDayList()
note N@1,0 | The new code has to go in here, next to tables, files and lists. One mistake, and booking is broken too.
N .. CafeApp
::

::uml With a design: the wish is one new class, and nothing else is touched
BookingDesk:dim@0,0 | + book(guest, seats, hour)
interface Notifier@1,0 | + tell(guest, text)
EmailNotifier:dim@0.5,1 | + tell(guest, text)
SmsNotifier:new@1.5,1 | + tell(guest, text)
BookingDesk --> Notifier
EmailNotifier ..|> Notifier
SmsNotifier ..|> Notifier
::

The violet box is new. The grey boxes did not change, so they cannot break. This is the whole goal of low-level design in one sentence: **a change should touch as little as possible.**

::plot The cost of one more wish, drawn without real numbers: the shape is what matters
x: how many wishes were built before
y: work for the next one
line Everything in one class [hot]: 0 1, 2 1.6, 4 2.8, 6 4.8, 8 7.6, 10 11.5
line Well-cut classes [good]: 0 1.8, 2 2, 4 2.2, 6 2.5, 8 2.8, 10 3.1
mark 2.8 2.08 a: from here the design pays off
::

In the first days, a design costs a little more. After a few wishes it pays back, again and again.

## What makes a design good?
::stack Four questions you can ask about every design
cols: Question | Good sign | Bad sign
{good} Can I read it? | Class names are words from the story | Names like Manager2 or DataHelper
{good} Can I change it? | One wish opens one or two classes | One wish opens half the program
{good} Can I test it? | One class runs alone, with small fake helpers | You must start everything first
{good} Can I trust it? | Each class protects its own data | Anybody can write anything anywhere
::

> warn: A design can also be too much|Ten classes for a program that adds two numbers is not a good design either. Interviewers notice both: too little and too much. The lessons on [KISS](kiss.html) and [YAGNI](yagni.html) show where to stop.

## Words you will hear
| Word | What it means |
| LLD or OOD | Designing the classes of one program. The interview about it has the same name |
| Machine coding | The same, but you must write a program that runs, in about 90 minutes |
| UML (Unified Modeling Language) | A set of agreed drawings, for example the class diagram |
| Design pattern | A well-known solution for a problem that comes back again and again |
| SOLID | Five short rules for good classes |

## The road through this course
::flow Six parts, one after the other. Press a box to open its first lesson
1 Classes and objects:s@0,0 | 2 Rules for good design:s@1,0 | 3 Drawings:s@2,0
4 Design patterns:s@0,1 | 5 How to act in the interview:s@1,1 | 6 Design questions:hl@2,1
1 Classes and objects > 2 Rules for good design
2 Rules for good design > 3 Drawings
3 Drawings > 4 Design patterns
4 Design patterns > 5 How to act in the interview
5 How to act in the interview > 6 Design questions
href 1 Classes and objects=classes-objects.html | 2 Rules for good design=dry.html | 3 Drawings=class-diagram.html | 4 Design patterns=design-patterns.html | 5 How to act in the interview=ood-approach.html | 6 Design questions=design-tic-tac-toe.html
::

All code is shown in Java and in Python. Choose your language once with the switch above the code. Every program on these pages was run before it was put here.

## The official words
| They say | It means |
| **HLD** | Short for high-level design: the big parts and the network between them |
| **Responsibility** | The one job that a class has |
| **Extensible, maintainable** | Easy to add something, and easy to change later |
| **Collaboration** | Classes work together to get one task done |

!! High-level design picks the big parts and how they talk over the network. Low-level design picks the classes inside one part, and how they work together.
!! My goal in low-level design is that a new wish touches as few classes as possible, best of all only one new class.
!! I start with what the program must do, then find the classes, then the lines between them, and only then I write code.

?? What is the difference between high-level and low-level design?
High-level design chooses servers, databases and how they talk. Low-level design chooses the classes, methods and interfaces inside one program.
?? "Design YouTube" and "Design a chess game": which one is which?
YouTube is high-level: many users, storage, network. Chess is low-level: pieces, a board, rules and turns inside one program.
?? Why is one big class a problem, if it works today?
Every new wish opens the same class, so each change can break things that have nothing to do with it.
?? Name the four signs of a good design.
It is easy to read, easy to change, easy to test, and each class protects its own data.
?? When is a design too much?
When there are more classes and interfaces than real reasons for them. A tiny program needs only a tiny design.
