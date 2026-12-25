title: Design a platform for online courses
sum: Chapters with lectures and quizzes, a progress bar that tells the truth, and one certificate at the end, not two.
words: online learning platform udemy coursera course lecture quiz module chapter enrollment progress percent certificate composite observer instructor student low level design
code: learn learn learn
---
Teachers build courses from chapters, lectures and quizzes. Students sign up, work through them and see how far they are. At 100 percent they get a certificate and the teacher gets a message. The key question is: **where does the progress live?**

> ex: The map and the stamp card|Along a hiking path stand eight boxes with a stamp in each. The map shows all boxes and is the same for everybody. But every hiker has **a card of their own** with the stamps so far. Nobody draws stamps on the map. The course is the map, the progress is the card.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} What is a course made of? | "Chapters, in them lectures and quizzes. Chapters may have chapters." | a tree
{hot} When is a part done? | "A lecture when it was watched, a quiz with enough points." | each kind has its own rule
{good} Progress in percent? | "Yes, for the course and for each chapter." | the same method for every part of the tree
{good} Does every part count the same? | "No, a long lecture counts more." | count minutes, not parts
{hot} What happens at the end? | "A certificate and a message to the teacher. Once!" | listeners, called exactly once
{warm} Payment, videos, forum? | "Leave them out." | name them, go on
::

## Name: the map and the cards
::cells One course, two students
row course: Flour 10 min, Kneading 20 min, Quiz 5 min, Heat 15 min
row Ben: done:ok, done:ok, 60 of 70:hot, :gap
row Cara: done:ok, :gap, :gap, :gap
note: The first row exists once. Each student has a row of their own.
::

The object for such a row is called **Enrolment** ("Ben is signed up for this course"). It belongs neither to Ben (who takes three courses) nor to the course (which has 900 students). It connects the two, like the loan in the [library](design-library.html).

## Draw
::tree The course "Baking bread", 50 minutes
Baking bread, 50 min
  The dough, 35 min
    Flour, 10 min
    Kneading, 20 min
    Quiz, 5 min
  The oven, 15 min
    Heat, 15 min
::

::uml Step 1: a chapter is a part and has parts
interface Part:hl@1,0 | + name(): String | + minutes(): int | + units(): List of Unit
Chapter:ok@0,1.4 | - parts: List of Part | + units(): List of Unit
interface Unit:new@1.9,1.4 | + passedWith(result): boolean
record Lecture@1.3,2.8 | always passed
record Quiz@2.5,2.8 | + needed: int
Chapter ..|> Part
Unit --|> Part
Chapter o--> 1..* Part: contains
Lecture ..|> Unit
Quiz ..|> Unit
::

This is the [Composite](composite.html) pattern. A `Unit` is a leaf, something you can finish. A `Chapter` only collects. The method `units()` gives all leaves below, however deep the tree is. So "percent of a chapter" and "percent of the course" are the same few lines.

::bars How far is Ben after Flour, Kneading and the quiz?
counting parts: 3 of 4 | 75 % | 75 | warm
counting minutes: 35 of 50 | 70 % | 70 | good
::

::uml Step 2: the card and the school
School:hl@0,0 | - enrolments: Map | - atTheEnd: List | + enrol(student, course): Enrolment | + report(enrolment, unit, result)
Enrolment:new@1.7,0 | + student: String | - done: Set of Unit | - finished: boolean | + report(unit, result): boolean | + percent(part): int
record Course@1.7,1.8 | + teacher: String | + content: Chapter
interface Listener:ok@0,1.8 | + finished(enrolment)
School *--> 0..* Enrolment
Enrolment --> 1 Course
School --> 0..* Listener: tells
::

## Write
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;

interface Part {
    String name();
    int minutes();
    List<Unit> units();                 // all lectures and quizzes inside
}
interface Unit extends Part {
    boolean passedWith(int result);
    default List<Unit> units() { return List.of(this); }
}
record Lecture(String name, int minutes) implements Unit {
    public boolean passedWith(int result) { return true; }
}
record Quiz(String name, int minutes, int needed) implements Unit {
    public boolean passedWith(int result) { return result >= needed; }
}
record Chapter(String name, List<Part> parts) implements Part {
    public int minutes() { return parts.stream().mapToInt(Part::minutes).sum(); }
    public List<Unit> units() {
        return parts.stream().flatMap(p -> p.units().stream()).toList();
    }
}
record Course(String teacher, Chapter content) { }
```
```python
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass
from threading import RLock, Thread

class Part(ABC):
    name: str

    @abstractmethod
    def minutes(self) -> int: ...

    @abstractmethod
    def units(self) -> list["Unit"]:
        """all lectures and quizzes inside"""

@dataclass(frozen=True)
class Unit(Part):
    name: str
    length: int

    def minutes(self) -> int:
        return self.length

    def units(self) -> list["Unit"]:
        return [self]

    @abstractmethod
    def passed_with(self, result: int) -> bool: ...

@dataclass(frozen=True)
class Lecture(Unit):
    def passed_with(self, result: int) -> bool:
        return True

@dataclass(frozen=True)
class Quiz(Unit):
    needed: int

    def passed_with(self, result: int) -> bool:
        return result >= self.needed

@dataclass(frozen=True)
class Chapter(Part):
    name: str
    parts: tuple[Part, ...]

    def minutes(self) -> int:
        return sum(p.minutes() for p in self.parts)

    def units(self) -> list[Unit]:
        return [u for p in self.parts for u in p.units()]

@dataclass(frozen=True)
class Course:
    teacher: str
    content: Chapter
```

The card stores only a **set of finished units**. The percent is worked out when somebody asks, so it can never be out of date. `report` answers one question: "did this result finish the course, **right now**?"

```java
class Enrolment {
    final String student;
    final Course course;
    private final Set<Unit> done = new HashSet<>();
    private boolean finished = false;

    Enrolment(String student, Course course) {
        this.student = student;
        this.course = course;
    }
    // true only once: when this result completes the course
    synchronized boolean report(Unit unit, int result) {
        if (!course.content().units().contains(unit))
            throw new IllegalArgumentException(unit.name() + " is not in this course");
        if (unit.passedWith(result)) done.add(unit);
        if (finished || percent(course.content()) < 100) return false;
        finished = true;
        return true;
    }
    synchronized int percent(Part part) {
        int ready = 0;
        for (Unit u : part.units()) if (done.contains(u)) ready += u.minutes();
        return 100 * ready / part.minutes();
    }
}

class School {
    private record Key(String student, Course course) { }
    private final Map<Key, Enrolment> enrolments = new ConcurrentHashMap<>();
    private final List<Consumer<Enrolment>> atTheEnd = new CopyOnWriteArrayList<>();

    void whenFinished(Consumer<Enrolment> listener) { atTheEnd.add(listener); }

    Enrolment enrol(String student, Course c) {
        return enrolments.computeIfAbsent(new Key(student, c),
            k -> new Enrolment(student, c));
    }
    void report(Enrolment e, Unit unit, int result) {
        if (e.report(unit, result)) atTheEnd.forEach(l -> l.accept(e));
    }
}
```
```python
class Enrolment:
    def __init__(self, student: str, course: Course) -> None:
        self.student = student
        self.course = course
        self._done: set[Unit] = set()
        self._finished = False
        self._lock = RLock()

    def report(self, unit: Unit, result: int) -> bool:
        """True only once: when this result completes the course"""
        with self._lock:
            if unit not in self.course.content.units():
                raise ValueError(f"{unit.name} is not in this course")
            if unit.passed_with(result):
                self._done.add(unit)
            if self._finished or self.percent(self.course.content) < 100:
                return False
            self._finished = True
            return True

    def percent(self, part: Part) -> int:
        with self._lock:
            ready = sum(u.minutes() for u in part.units() if u in self._done)
            return 100 * ready // part.minutes()

class School:
    def __init__(self) -> None:
        self._enrolments: dict[tuple[str, Course], Enrolment] = {}
        self._at_the_end: list[Callable[[Enrolment], None]] = []
        self._lock = RLock()

    def when_finished(self, listener: Callable[[Enrolment], None]) -> None:
        self._at_the_end.append(listener)

    def enrol(self, student: str, c: Course) -> Enrolment:
        with self._lock:
            return self._enrolments.setdefault((student, c), Enrolment(student, c))

    def report(self, e: Enrolment, unit: Unit, result: int) -> None:
        if e.report(unit, result):
            for listener in self._at_the_end:
                listener(e)
```

If Ben signs up twice, the same card comes back, not an empty new one. Now Ben learns to bake:

```java
Unit flour = new Lecture("Flour", 10), kneading = new Lecture("Kneading", 20);
Unit quiz = new Quiz("Quiz", 5, 70), heat = new Lecture("Heat", 15);
Chapter dough = new Chapter("The dough", List.of(flour, kneading, quiz));
Chapter oven = new Chapter("The oven", List.of(heat));
Course bread = new Course("Eve", new Chapter("Baking bread", List.of(dough, oven)));

School school = new School();
school.whenFinished(e -> System.out.println("  certificate for " + e.student));
school.whenFinished(e -> System.out.println("  message to " + e.course.teacher()));
Enrolment ben = school.enrol("Ben", bread);
Runnable show = () -> System.out.println("dough " + ben.percent(dough)
    + " %, all " + ben.percent(bread.content()) + " %");
school.report(ben, flour, 0);
school.report(ben, kneading, 0);
school.report(ben, quiz, 60);
show.run();
school.report(ben, quiz, 80);
show.run();
school.report(ben, heat, 0);
school.report(ben, heat, 0);

AtomicInteger certificates = new AtomicInteger();
School busy = new School();
busy.whenFinished(e -> certificates.incrementAndGet());
Thread[] devices = new Thread[2];
for (int d = 0; d < 2; d++) {
    Chapter mine = d == 0 ? dough : oven;
    devices[d] = new Thread(() -> {
        for (int i = 0; i < 300; i++) {
            Enrolment e = busy.enrol("student " + i, bread);
            for (Unit u : mine.units()) busy.report(e, u, 100);
        }
    });
    devices[d].start();
}
for (Thread d : devices) d.join();
System.out.println(certificates + " certificates for 300 students");
```
```python
flour, kneading = Lecture("Flour", 10), Lecture("Kneading", 20)
quiz, heat = Quiz("Quiz", 5, 70), Lecture("Heat", 15)
dough = Chapter("The dough", (flour, kneading, quiz))
oven = Chapter("The oven", (heat,))
bread = Course("Eve", Chapter("Baking bread", (dough, oven)))

school = School()
school.when_finished(lambda e: print("  certificate for", e.student))
school.when_finished(lambda e: print("  message to", e.course.teacher))
ben = school.enrol("Ben", bread)
school.report(ben, flour, 0)
school.report(ben, kneading, 0)
school.report(ben, quiz, 60)
print(f"dough {ben.percent(dough)} %, all {ben.percent(bread.content)} %")
school.report(ben, quiz, 80)
print(f"dough {ben.percent(dough)} %, all {ben.percent(bread.content)} %")
school.report(ben, heat, 0)
school.report(ben, heat, 0)

certificates: list[str] = []
busy = School()
busy.when_finished(lambda e: certificates.append(e.student))

def learn(mine: Chapter) -> None:
    for i in range(300):
        e = busy.enrol(f"student {i}", bread)
        for u in mine.units():
            busy.report(e, u, 100)

devices = [Thread(target=learn, args=(chapter,)) for chapter in (dough, oven)]
for d in devices:
    d.start()
for d in devices:
    d.join()
print(len(certificates), "certificates for 300 students")
```
```text
dough 85 %, all 60 %
dough 100 %, all 70 %
  certificate for Ben
  message to Eve
300 certificates for 300 students
```

## Change: phone and laptop at once
Cara finishes the last quiz on the laptop while the phone reports the last lecture. Both requests see "100 percent". Without care there are two certificates.

::lanes Who gives the certificate?
x: 0, 1, 2, 3, 4
lane Laptop :: 0-1 quiz done:ok; 1-2 100 %, first:ok
lane Phone :: 0-2 waits; 2-3 lecture done:ok; 3-4 not the first:warm
mark 2: finished is now true
::

"Is it 100 percent?", "was it finished before?" and "write finished" happen under the lock of **this one card**. Only the first one gets `true` back. The listeners run after that, outside the lock. 900 other students do not wait, they have their own cards.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} A new kind of unit, "homework" | one more class with its own `passedWith`
{good} A badge after the course | one more listener
{tcp} The teacher adds a lecture later | percent goes down, but `finished` and the certificate stay
{warm} The course changes a lot | versions: a card belongs to version 3 of the course
{tcp} Chapter 2 only after chapter 1 | `report` first asks `percent(before) == 100`
::

## How to say it
> "A course is a tree of chapters, lectures and quizzes, so I use Composite. The progress is not in the tree but in an enrolment, one per student and course, which holds the set of finished units. The percent is computed from it by minutes. When a report completes the course, the enrolment says so exactly once, and then the listeners make the certificate and tell the teacher."

## The official words
| They say | It means |
| **Enrollment** | The American spelling of enrolment |
| **Module** | Another word for a chapter |
| **Observer pattern** | The listeners that hear "finished" |
| **Derived value** | The percent is computed when somebody asks, not stored |

!! The course is the same for all. The progress lives in the enrolment.
!! Store what is finished, compute the percent.
!! "Finished" is noticed under a lock, so there is one certificate, not two.

?? Why is the progress not stored in the lecture?
The lecture exists once for all students. A mark "done" in it would be true for everybody.
?? What does the Composite pattern bring here?
Chapter, lecture and quiz can be asked the same questions. So one method computes the percent for a chapter and for the whole course, however deep the tree is.
?? Why do you count minutes and not units?
A lecture of 60 minutes and a quiz of 2 minutes are not the same amount of work. With minutes the progress bar tells the truth.
?? How do you avoid two certificates when two reports arrive at once?
The card has a lock and a mark "finished". Checking and setting it is one step, and only the first report gets the answer true.
?? The teacher adds a lecture after Ben got the certificate. What happens?
The percent goes below 100, but finished stays true. So the certificate stays valid, and no second one is made.
