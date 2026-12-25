title: Five kinds of low-level design interviews
sum: Whiteboard design, machine coding, concurrency, API design and database tables: what each one looks like, what is judged, and how to find out which one you get.
words: types of lld interviews machine coding round ood interview concurrency interview api design schema design format duration recruiter whiteboard what to expect
---
"We have a low-level design round" can mean five different things. In one you draw classes and talk. In another you sit alone for 90 minutes and must hand in a program that runs. So the first job is to find out **which kind** is waiting for you.

::tree One name, five kinds of interviews
LLD interview*
  1 Design and^talk
  2 Machine^coding
  3 Threads
  4 API design
  5 Database^tables
::

::stack The five kinds, side by side
cols: Kind | Usual time | What you hand in | How much you talk
{good} Design and talk (OOD) | 45 to 60 min | Class diagram, main methods, some code | All the time
{tcp} Machine coding | 60 to 120 min | A program that runs | Little, mostly at the end
{app} Threads (concurrency) | 45 to 90 min | Code that is right with many threads | A lot
{ip} API design | 30 to 45 min | A list of calls with their answers | All the time
{eth} Database tables (schema) | 30 to 45 min | Tables, keys, a few queries | A lot
::

This course prepares you for the first two in full, and for the third in the chapters about [threads](threads.html) and [concurrency](concurrency.html). The last two are mostly small parts of other rounds.

## 1. Design and talk
The most common kind in large companies. You get one sentence, for example "Design an elevator for an office building". You ask questions, draw the classes, explain your reasons, and write the most important code. It does not have to run, but it should look like real code.

::uml What stands on the board after 20 minutes: boxes, lines, main methods
Building@0,0 | - elevators: List<Elevator> | + call(floor, direction)
Elevator:hl@1,0 | - floor: int | - stops: SortedSet<Integer> | + goTo(floor) | + step()
enum Direction@2,0 | UP | DOWN | NONE
interface Chooser@0,1 | + pick(elevators, floor): Elevator
Building 1 *-- 1..* Elevator
Elevator --> Direction
Building --> Chooser: which one comes?
::

- **Judged:** your questions, clear classes, one job for each class, the reasons for your choices, how you take a hint.
- **Danger:** silence. If you think for five minutes without a word, nobody can help you or give you points.

## 2. Machine coding
You get a page of text and an empty project. After 60 to 120 minutes your program must run and print the right lines. Somebody reads the code afterwards and changes one wish to see what happens.

::note What the task often looks like: commands go in, lines come out
> add_table T1 4 || a command from the input file
OK || your program answers with exactly this line
> book Anna 3 19 || Anna, 3 people, 19 o'clock
BOOKED T1 || the right answer, in the right form
> book Ben 6 19 || no table is large enough
NO TABLE || a normal answer, not a crash
::

- **Judged:** does it run, are all wishes built, is it split into sensible classes, are mistakes in the input handled.
- **Danger:** a beautiful design that does not start. A small part that runs beats a large part that does not.

::lanes A good use of 90 minutes
x: 0, 10, 20, 30, 40, 50, 60, 70, 80, 90 min
lane You :: 0-1 read, ask:cool; 1-2 plan:cool; 2-5 main path runs:ok; 5-7 the other wishes; 7-8 bad input:warm; 8-9 clean up:ok
mark 5: from here you always have something that runs
::

The full way of working is in [machine coding](machine-coding.html).

## 3. Threads
A **thread** is one worker inside a program. With two workers, both can touch the same data at the same moment. The question is always: what goes wrong, and how do you stop it?

::lanes Two guests, one last seat: both look before one has written
x: 1, 2, 3, 4, 5
lane Anna's thread :: 0-1 seat free? yes; 2-3 book for Anna:hot
lane Ben's thread :: 1-2 seat free? yes; 3-4 book for Ben:hot
mark 4: sold twice
::

- **Judged:** do you see the danger, do you choose the right lock, do you avoid two workers waiting for each other forever.
- **Danger:** putting a lock around everything. Then it is right, but slow.

## 4. API design
An **API** is the list of calls that other programmers may use. You write names, inputs, answers and errors, but not the inside.

::note Three calls for a table booking service
POST /bookings {"seats": 3, "hour": 19} || make a booking
201 Created {"id": 77, "table": "T1"} || the answer when it worked
409 Conflict {"error": "no table free"} || the answer when it did not
GET /bookings/77 || read one booking
DELETE /bookings/77 || cancel it
::

- **Judged:** clear names, the same style everywhere, useful errors, room for later changes.

## 5. Database tables
You turn the story into tables: which columns, which key, which table points to which.

::tables The same café as tables
[tables] id, seats
1, 4
2, 2
op each booking points to a table
[bookings] id, table_id, guest, hour
77, 1, Anna, 19 !ok
78, 2, Ben, 20
::

- **Judged:** nothing is stored twice, keys and unique rules are right, the common questions can be answered quickly.

## What is judged most in each kind?
::stack Where the points are
cols: | Talking and reasons | Class structure | Running code | Correct with threads
{plain} Design and talk | **very much** | **very much** | a little | sometimes
{plain} Machine coding | a little | much | **very much** | rarely
{plain} Threads | much | a little | much | **very much**
{plain} API design | **very much** | a little | no | no
{plain} Tables | much | no | a little (queries) | sometimes
::

## How to find out which kind you get
Ask. It is a normal question, and it makes a good impression.

::seq A short mail to the recruiter saves you days of wrong practice
You | Recruiter
0>1: Is it drawing and talking, or code that must run?
1>0: Code that runs, 90 minutes
0>1: May I use my own editor and language?
1>0: Yes, any language
0>1: Will there be questions about threads or databases?
1+>0: Maybe one at the end
::

If you get no clear answer, use these signs. They are only habits, not rules:

| Kind of company | Often asks |
| Large tech companies | Design and talk |
| Many start-ups and shops in India | Machine coding |
| Banks and trading firms | Threads and speed |
| Companies that sell to programmers | API design |

> tip: If you still do not know|Prepare for "design and talk", but type every solution once until it runs. That covers four of the five kinds.

## The official words
| They say | It means |
| **Race condition** | Two threads look and act at the same moment, and the result is wrong |
| **Take-home task** | You solve it at home, in hours or days, and send it back |
| **Endpoint** | One call of an API, for example `POST /bookings` |
| **Follow-up question** | "What if ...?" Shows whether your design survives a change |
| **Thread-safe** | Right, however many threads use it at the same moment |

!! Before I start: should I focus on the class design, or do you want code that runs at the end?
!! In a machine coding round I first make the main path run from start to end, and then I add the other wishes one by one.
!! For every shared piece of data I ask: what happens if two threads touch it at the same moment?

?? What is the main difference between a design round and a machine coding round?
In a design round you are judged on talking, structure and reasons. In machine coding the program must really run and give the right answers.
?? You have 90 minutes for machine coding. When should the main path run?
After about half of the time. From then on you always have something to hand in.
?? What does a concurrency round want to see?
That you find the data that several threads share, name what can go wrong, and protect it without locking everything.
?? How do you find out which kind you will get?
Ask the recruiter: talk or running code, how long, which language, threads or databases.
?? Which kind should you prepare for if nobody tells you?
Design and talk, but with every solution typed until it runs.
