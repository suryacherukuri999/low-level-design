title: S: one class, one reason to change
sum: What a "responsibility" really is, how to find classes with too many of them, and how far to split.
words: srp single responsibility principle god class reason to change actor cohesion split class extract class one job solid s
code: bad good good
---
The **single responsibility principle** says: *a class should have only one reason to change.* Not "only one method". The question is: **who** could come and ask you to change this class? If three different people can, the class has three jobs.

> ex: The teacher's desk|Anna teaches maths, repairs the projector, cooks in the school kitchen and does the accounts. When the kitchen gets a new stove, maths is cancelled. Not because maths changed, but because one person has four jobs.

## The problem: an exam that does everything
A school program has a class `Exam`. It calculates the mark, saves it and writes a mail to the parents.

::uml One class, three jobs
Exam:bad@0,0 | - name: String | - points: int | + mark(): int | + save() | + mailParents()
::

```java
class Exam {
    private final String name;
    private final int points;
    Exam(String name, int points) { this.name = name; this.points = points; }

    int mark() { return points >= 90 ? 1 : points >= 75 ? 2 : points >= 50 ? 3 : 5; }

    void save() {
        System.out.println("INSERT INTO exams VALUES ('" + name + "', " + mark() + ")");
    }

    void mailParents() {
        System.out.println("Dear parents, " + name + " got a " + mark());
    }
}

Exam exam = new Exam("Ben", 78);
exam.save();
exam.mailParents();
```
```python
class Exam:
    def __init__(self, name: str, points: int) -> None:
        self._name = name
        self._points = points

    def mark(self) -> int:
        if self._points >= 90:
            return 1
        if self._points >= 75:
            return 2
        return 3 if self._points >= 50 else 5

    def save(self) -> None:
        print(f"INSERT INTO exams VALUES ('{self._name}', {self.mark()})")

    def mail_parents(self) -> None:
        print(f"Dear parents, {self._name} got a {self.mark()}")

exam = Exam("Ben", 78)
exam.save()
exam.mail_parents()
```
```text
INSERT INTO exams VALUES ('Ben', 2)
Dear parents, Ben got a 2
```

Who can come and ask for a change?

::flow Three people, three reasons, one class
Head teacher:c@0,0 | Database team:c@0,1 | Office:c@0,2
Exam:bad@1.3,1
Head teacher > Exam: new marks from September
Database team > Exam: a new table
Office > Exam: a friendlier letter
::

Three things go wrong with such a class:

1. **Changes disturb each other.** Two people work in the same file on the same day.
2. **Accidents travel.** Somebody improves the letter and breaks the marks.
3. **Testing is heavy.** To check "78 points give a 2" you need a database and a mail server.

## The cure: split by reason
::uml Each reason has its own class
record Exam:ok@1,0 | + name: String | + points: int | + mark(): int
ExamStore@0,1 | + save(exam) | ParentMail@2,1 | + send(exam)
ExamOffice@1,2 | + finish(exam)
ExamStore ..> Exam: reads
ParentMail ..> Exam: reads
ExamOffice --> ExamStore
ExamOffice --> ParentMail
::

```java
record Exam(String name, int points) {
    int mark() { return points >= 90 ? 1 : points >= 75 ? 2 : points >= 50 ? 3 : 5; }
}

class ExamStore {
    void save(Exam e) { System.out.println("saved " + e.name() + " with " + e.mark()); }
}

class ParentMail {
    String text(Exam e) {
        return "Dear parents, " + e.name() + " got a " + e.mark() + ".";
    }
    void send(Exam e) { System.out.println(text(e)); }
}

class ExamOffice {
    private final ExamStore store = new ExamStore();
    private final ParentMail mail = new ParentMail();

    void finish(Exam e) {
        store.save(e);
        mail.send(e);
    }
}
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Exam:
    name: str
    points: int

    def mark(self) -> int:
        if self.points >= 90:
            return 1
        if self.points >= 75:
            return 2
        return 3 if self.points >= 50 else 5

class ExamStore:
    def save(self, e: Exam) -> None:
        print(f"saved {e.name} with {e.mark()}")

class ParentMail:
    def text(self, e: Exam) -> str:
        return f"Dear parents, {e.name} got a {e.mark()}."

    def send(self, e: Exam) -> None:
        print(self.text(e))

class ExamOffice:
    def __init__(self) -> None:
        self._store = ExamStore()
        self._mail = ParentMail()

    def finish(self, e: Exam) -> None:
        self._store.save(e)
        self._mail.send(e)
```

```java
new ExamOffice().finish(new Exam("Ben", 78));
for (int p : new int[] {74, 75, 89, 90}) System.out.print(new Exam("x", p).mark() + " ");
System.out.println();
```
```python
ExamOffice().finish(Exam("Ben", 78))
print("".join(f"{Exam('x', p).mark()} " for p in (74, 75, 89, 90)))
```
```text
saved Ben with 2
Dear parents, Ben got a 2.
3 2 2 1 
```

The marks can now be tested at their borders in one line, without database and mail.

::useq The office only says who is next
You:actor | office: ExamOffice | store: ExamStore | mail: ParentMail
0>1: finish(exam)
1>2: save(exam)
2-->1: done
1>3: send(exam)
3-->1: done
1-->0: done
::

"But now `ExamOffice` does two things!" No. It has **one** job: to know the order of the steps. It changes when the *process* changes, not when the letter or the table changes.

## One responsibility is not one method
The rule is often misunderstood. `BusCard` has `topUp`, `ride` and `block`. Three methods, but one topic and one kind of person who asks for changes: the ticket department. That is fine.

::stack Too much, right, too little
cols: | How it looks | What it feels like
{hot} Too much in one class | `UserManager`: login, photo, invoice, mail | Everybody works in the same file
{good} Right | `Exam`, `ExamStore`, `ParentMail` | A wish opens one class
{warm} Split too far | `MarkCalculator`, `MarkRounder`, `MarkProvider` | You open five files to read one sentence
::

## How to find the jobs
::steps Four questions for a class that feels too big
Describe it in one sentence | If you need "and", there are probably two jobs | the "and" test
Who asks for changes? | Write down the people or departments | the "who" test
Which methods use which fields? | Separate islands are separate classes | the island test
What do I need to test it? | If a rule needs a database, two jobs are mixed | the test test
::

The "island test" is shown with a picture in [Coupling and cohesion](coupling-cohesion.html).

## In a design question
Three splits are nearly always right, and you can do them without long thinking:

- **Rule and output.** The game board does not print itself.
- **Thing and collection.** `Book` knows its title, `Shelf` finds books.
- **Thing and price.** `Ticket` knows its times, `PriceRule` calculates the money.

> tip: Say it while you draw|"The ticket only knows when the car came. The price is a separate class, because prices change every year and tickets do not." This one sentence shows S without naming it.

## The official words
| They say | It means |
| **SRP (single responsibility principle)** | One class, one reason to change |
| **God class** | A class that does everything and knows everybody |
| **Extract class** | Moving one job out of a class into a new one |
| **Separation of concerns** | The same idea for whole programs, not only for classes |

!! One reason to change means: one kind of person who can ask for a change.
!! I separate rules from storing and from showing. Then I can test the rule in one line.
!! A class may have many methods, as long as they all serve the same job.

?? What does "one reason to change" mean?
Only one kind of wish, from one kind of person, should make you open the class.
?? Is a class with six methods against this rule?
Not if all six belong to the same job. The number of methods is not the point.
?? Which three jobs did the first `Exam` class have?
Calculating the mark, saving it, and writing to the parents.
?? Does `ExamOffice` break the rule because it calls two others?
No. Its single job is the order of the steps. The details are in the other classes.
?? What is the danger of splitting too much?
You must open many tiny files to understand one simple thing. The parts have names but no meaning of their own.
